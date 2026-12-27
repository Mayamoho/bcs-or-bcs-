-- +goose Up
-- =============================================================================
-- BCS or BCS: initial schema
-- Conventions used in every table:
--   * marks are stored x100 as integers (0.5 mark = 50), so scoring never rounds
--   * money is whole BDT stored as INTEGER
--   * every time is TIMESTAMPTZ (UTC on disk, converted to Dhaka time in code)
-- =============================================================================

-- ---------- Closed sets of values. The database rejects anything else. ----------
CREATE TYPE user_role       AS ENUM ('learner', 'editor', 'admin');
CREATE TYPE user_status     AS ENUM ('active', 'suspended');
CREATE TYPE exam_mode       AS ENUM ('full_mock', 'quick_run', 'daily_practice', 'vault_retry');
CREATE TYPE attempt_status  AS ENUM ('in_progress', 'submitted', 'auto_submitted');
CREATE TYPE payment_status  AS ENUM ('pending', 'succeeded', 'failed', 'cancelled');
CREATE TYPE vault_status    AS ENUM ('active', 'mastered');
CREATE TYPE question_source AS ENUM ('official', 'sample', 'admin');
CREATE TYPE report_status   AS ENUM ('open', 'resolved', 'rejected');

-- ============================== Identity module ==============================
CREATE TABLE users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           TEXT        NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    email          TEXT        NOT NULL CHECK (email = lower(email) AND char_length(email) <= 254),
    password_hash  TEXT        NOT NULL,                       -- argon2id, never plain text
    target_bcs     SMALLINT    NOT NULL DEFAULT 52 CHECK (target_bcs BETWEEN 40 AND 99),
    role           user_role   NOT NULL DEFAULT 'learner',
    status         user_status NOT NULL DEFAULT 'active',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login_at  TIMESTAMPTZ                                 -- NULL = has never logged in
);
CREATE UNIQUE INDEX uq_users_email ON users (email);
CREATE INDEX idx_users_created ON users (created_at DESC);

-- One row per refresh token. A login starts a "family"; every refresh adds a new
-- token to it. Seeing a used token again means theft, so the family is revoked.
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    family_id   UUID        NOT NULL,
    token_hash  BYTEA       NOT NULL UNIQUE,                   -- SHA-256 of the token
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,                                   -- set when rotated
    revoked_at  TIMESTAMPTZ,                                   -- set on logout or theft
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_family ON refresh_tokens (family_id);
CREATE INDEX idx_refresh_user   ON refresh_tokens (user_id);

-- =============================== Billing module ===============================
CREATE TABLE plans (
    code           TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9_]{3,40}$'),
    name           TEXT     NOT NULL,
    price_bdt      INTEGER  NOT NULL CHECK (price_bdt >= 0),
    duration_days  INTEGER  NOT NULL CHECK (duration_days BETWEEN 1 AND 1095),
    is_highlighted BOOLEAN  NOT NULL DEFAULT false,
    is_active      BOOLEAN  NOT NULL DEFAULT true,
    sort_order     SMALLINT NOT NULL DEFAULT 0
);

-- Partner codes: a coaching centre or educator shares a code, the learner gets a
-- discount, and the partner earns a commission that finance can read from payments.
CREATE TABLE coupons (
    code                TEXT PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{3,24}$'),
    partner_name        TEXT        NOT NULL,
    percent_off         SMALLINT    NOT NULL CHECK (percent_off BETWEEN 1 AND 90),
    commission_percent  SMALLINT    NOT NULL DEFAULT 0 CHECK (commission_percent BETWEEN 0 AND 50),
    max_redemptions     INTEGER     CHECK (max_redemptions > 0),   -- NULL = unlimited
    redeemed_count      INTEGER     NOT NULL DEFAULT 0 CHECK (redeemed_count >= 0),
    expires_at          TIMESTAMPTZ,                               -- NULL = never expires
    is_active           BOOLEAN     NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (max_redemptions IS NULL OR redeemed_count <= max_redemptions)
);

CREATE TABLE payments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID           NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    plan_code        TEXT           NOT NULL REFERENCES plans (code) ON DELETE RESTRICT,
    coupon_code      TEXT           REFERENCES coupons (code) ON DELETE RESTRICT,
    list_price_bdt   INTEGER        NOT NULL CHECK (list_price_bdt >= 0),
    discount_bdt     INTEGER        NOT NULL DEFAULT 0 CHECK (discount_bdt >= 0),
    amount_bdt       INTEGER        NOT NULL CHECK (amount_bdt >= 0),
    commission_bdt   INTEGER        NOT NULL DEFAULT 0 CHECK (commission_bdt >= 0),
    duration_days    INTEGER        NOT NULL CHECK (duration_days > 0), -- price and term are frozen at checkout
    gateway          TEXT           NOT NULL,
    method           TEXT           NOT NULL CHECK (method IN ('bkash', 'nagad', 'card')),
    status           payment_status NOT NULL DEFAULT 'pending',
    idempotency_key  TEXT           NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 80),
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    completed_at     TIMESTAMPTZ,
    CHECK (amount_bdt = list_price_bdt - discount_bdt),
    UNIQUE (user_id, idempotency_key)                          -- a double click cannot charge twice
);
CREATE INDEX idx_payments_user    ON payments (user_id, created_at DESC);
CREATE INDEX idx_payments_success ON payments (completed_at DESC) WHERE status = 'succeeded';

CREATE TABLE subscriptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    payment_id  UUID        UNIQUE REFERENCES payments (id) ON DELETE RESTRICT, -- NULL = granted by an admin
    plan_code   TEXT        NOT NULL REFERENCES plans (code) ON DELETE RESTRICT,
    starts_at   TIMESTAMPTZ NOT NULL,
    ends_at     TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at)
);
CREATE INDEX idx_subscriptions_user ON subscriptions (user_id, ends_at DESC) WHERE revoked_at IS NULL;

-- =============================== Catalog module ===============================
CREATE TABLE subjects (
    id              INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name            TEXT     NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 120),
    name_bn         TEXT     NOT NULL DEFAULT '',
    syllabus_marks  SMALLINT NOT NULL DEFAULT 10 CHECK (syllabus_marks BETWEEN 0 AND 200), -- marks out of 200 in the BPSC syllabus
    sort_order      SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE topics (
    id          INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    subject_id  INTEGER NOT NULL REFERENCES subjects (id) ON DELETE RESTRICT,
    name        TEXT    NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
    UNIQUE (subject_id, name)
);

CREATE TABLE questions (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    external_ref    TEXT            UNIQUE,                    -- e.g. markora-17; makes re-seeding safe
    topic_id        INTEGER         NOT NULL REFERENCES topics (id) ON DELETE RESTRICT,
    body            TEXT            NOT NULL CHECK (char_length(body) BETWEEN 3 AND 2000),
    option_a        TEXT            NOT NULL CHECK (option_a <> ''),
    option_b        TEXT            NOT NULL CHECK (option_b <> ''),
    option_c        TEXT            NOT NULL CHECK (option_c <> ''),
    option_d        TEXT            NOT NULL CHECK (option_d <> ''),
    correct_option  CHAR(1)         NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    explanation     TEXT            NOT NULL DEFAULT '',
    simple_example  TEXT            NOT NULL DEFAULT '',       -- used when no AI key is configured
    language        CHAR(2)         NOT NULL DEFAULT 'en' CHECK (language IN ('bn', 'en')),
    source          question_source NOT NULL DEFAULT 'admin',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ                                -- soft delete keeps old results readable
);
-- The same question with the same options cannot be added twice.
CREATE UNIQUE INDEX uq_questions_content
    ON questions (md5(body || '|' || option_a || '|' || option_b || '|' || option_c || '|' || option_d))
    WHERE deleted_at IS NULL;
CREATE INDEX idx_questions_topic ON questions (topic_id) WHERE deleted_at IS NULL;

CREATE TABLE question_reports (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question_id  BIGINT        NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    user_id      UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    reason       TEXT          NOT NULL CHECK (reason IN ('wrong_answer', 'typo', 'outdated', 'unclear')),
    note         TEXT          NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
    status       report_status NOT NULL DEFAULT 'open',
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    resolved_at  TIMESTAMPTZ,
    UNIQUE (question_id, user_id)                              -- one report per learner per question
);
CREATE INDEX idx_reports_open ON question_reports (created_at) WHERE status = 'open';

-- ================================ Exam module =================================
-- One row per exam mode. Admins change these rows; running exams keep the copy
-- that was taken when they started.
CREATE TABLE exam_configs (
    mode                exam_mode PRIMARY KEY,
    title               TEXT        NOT NULL,
    question_count      SMALLINT    NOT NULL CHECK (question_count BETWEEN 1 AND 200),
    duration_seconds    INTEGER     NOT NULL CHECK (duration_seconds BETWEEN 60 AND 14400),
    marks_correct_x100  INTEGER     NOT NULL DEFAULT 100 CHECK (marks_correct_x100 BETWEEN 1 AND 1000),
    marks_wrong_x100    INTEGER     NOT NULL DEFAULT 50 CHECK (marks_wrong_x100 BETWEEN 0 AND 1000),
    pass_percent        SMALLINT    NOT NULL DEFAULT 50 CHECK (pass_percent BETWEEN 0 AND 100),
    free_daily_limit    SMALLINT    CHECK (free_daily_limit >= 0),  -- NULL = unlimited, 0 = Pro only
    pro_daily_limit     SMALLINT    CHECK (pro_daily_limit >= 0),   -- NULL = unlimited
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE app_settings (
    key          TEXT PRIMARY KEY,
    value        INTEGER NOT NULL CHECK (value BETWEEN 0 AND 100000),
    description  TEXT    NOT NULL
);

CREATE TABLE attempts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID           NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    mode                exam_mode      NOT NULL,
    status              attempt_status NOT NULL DEFAULT 'in_progress',
    question_count      SMALLINT       NOT NULL CHECK (question_count > 0),
    marks_correct_x100  INTEGER        NOT NULL,
    marks_wrong_x100    INTEGER        NOT NULL,
    pass_percent        SMALLINT       NOT NULL,
    started_at          TIMESTAMPTZ    NOT NULL,
    expires_at          TIMESTAMPTZ    NOT NULL,               -- the only clock that matters
    submitted_at        TIMESTAMPTZ,
    correct_count       SMALLINT,
    wrong_count         SMALLINT,
    skipped_count       SMALLINT,
    score_x100          INTEGER,
    percentage          NUMERIC(5, 2),
    passed              BOOLEAN,
    CHECK (expires_at > started_at),
    -- A finished attempt always has a complete result; a running one never does.
    CHECK ((status = 'in_progress') = (submitted_at IS NULL)),
    CHECK (status = 'in_progress' OR (score_x100 IS NOT NULL AND passed IS NOT NULL
           AND correct_count + wrong_count + skipped_count = question_count))
);
-- The most important index here: a learner can have one running exam per mode.
CREATE UNIQUE INDEX uq_attempts_running ON attempts (user_id, mode) WHERE status = 'in_progress';
CREATE INDEX idx_attempts_history ON attempts (user_id, started_at DESC);
CREATE INDEX idx_attempts_expiry  ON attempts (expires_at) WHERE status = 'in_progress';
CREATE INDEX idx_attempts_recent  ON attempts (started_at DESC);

CREATE TABLE attempt_questions (
    attempt_id       UUID     NOT NULL REFERENCES attempts (id) ON DELETE CASCADE,
    position         SMALLINT NOT NULL CHECK (position > 0),
    question_id      BIGINT   NOT NULL REFERENCES questions (id) ON DELETE RESTRICT,
    correct_option   CHAR(1)  NOT NULL,                        -- frozen, so later edits cannot change a result
    selected_option  CHAR(1)  CHECK (selected_option IN ('A', 'B', 'C', 'D')), -- NULL = not answered
    is_marked        BOOLEAN  NOT NULL DEFAULT false,          -- Mark for Review
    is_guess         BOOLEAN  NOT NULL DEFAULT false,          -- learner said "I am guessing"
    client_seq       BIGINT   NOT NULL DEFAULT 0,              -- newest change wins when offline edits arrive late
    PRIMARY KEY (attempt_id, position),
    UNIQUE (attempt_id, question_id)
);
CREATE INDEX idx_attempt_questions_question ON attempt_questions (question_id);

-- ================================ Vault module ================================
CREATE TABLE vault_items (
    user_id         UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    question_id     BIGINT       NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    status          vault_status NOT NULL DEFAULT 'active',
    correct_streak  SMALLINT     NOT NULL DEFAULT 0 CHECK (correct_streak >= 0),
    wrong_count     INTEGER      NOT NULL DEFAULT 0,
    skipped_count   INTEGER      NOT NULL DEFAULT 0,
    first_missed_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_seen_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    mastered_at     TIMESTAMPTZ,
    PRIMARY KEY (user_id, question_id),
    CHECK ((status = 'mastered') = (mastered_at IS NOT NULL))
);
CREATE INDEX idx_vault_due ON vault_items (user_id, last_seen_at) WHERE status = 'active';

-- ================================== AI module =================================
-- An explanation is the same for everyone who picked the same wrong option, so it
-- is generated once and shared. This keeps the AI bill flat as users grow.
CREATE TABLE ai_explanations (
    question_id      BIGINT      NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    selected_option  CHAR(1)     NOT NULL,                     -- '-' = the learner skipped it
    language         CHAR(2)     NOT NULL,
    provider         TEXT        NOT NULL,
    content          JSONB       NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (question_id, selected_option, language)
);

CREATE TABLE ai_strategies (
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    stats_hash  TEXT        NOT NULL,                          -- same results = same strategy, no new AI call
    language    CHAR(2)     NOT NULL,
    provider    TEXT        NOT NULL,
    content     JSONB       NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, stats_hash, language)
);

CREATE TABLE ai_usage (
    user_id  UUID    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day      DATE    NOT NULL,
    calls    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

-- ================================ Admin module ================================
CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id    UUID        REFERENCES users (id) ON DELETE SET NULL, -- NULL = the system or a removed user
    action      TEXT        NOT NULL,
    entity      TEXT        NOT NULL,
    entity_id   TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_recent ON audit_log (created_at DESC);

-- A handful of business events recorded by the server. They answer one question:
-- where between sign-up and payment do learners stop?
CREATE TABLE product_events (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     UUID        REFERENCES users (id) ON DELETE SET NULL,
    name        TEXT        NOT NULL,
    detail      TEXT        NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_events_name ON product_events (name, created_at DESC);

-- =============================== Default data ================================
INSERT INTO exam_configs (mode, title, question_count, duration_seconds, free_daily_limit, pro_daily_limit) VALUES
    ('full_mock',      'Full Mock Exam',    100, 3600, 0, NULL),  -- Pro only
    ('quick_run',      'Quick Commute Run',  50, 1800, 1, NULL),  -- one a day on Free
    ('daily_practice', 'Daily Practice',     10,  600, 2, NULL),  -- two short sets a day on Free
    ('vault_retry',    'Mistake Vault',      20, 1200, 0, NULL);  -- Pro only

INSERT INTO app_settings (key, value, description) VALUES
    ('vault_mastery_target', 2,  'Correct answers in a row needed to master a vault question'),
    ('ai_daily_limit',       30, 'AI requests a Pro learner can make per day');

INSERT INTO plans (code, name, price_bdt, duration_days, is_highlighted, sort_order) VALUES
    ('pro_week',   'Commuter Week',   39,   7, false, 1),
    ('pro_month',  'Pro Month',      129,  30, false, 2),
    ('pro_season', 'Prelim Season',  449, 150, true,  3),
    ('pro_year',   'Pro Year',       899, 365, false, 4);

-- +goose Down
DROP TABLE IF EXISTS product_events, audit_log, ai_usage, ai_strategies, ai_explanations, vault_items,
    attempt_questions, attempts, app_settings, exam_configs, question_reports, questions, topics, subjects,
    subscriptions, payments, coupons, plans, refresh_tokens, users;
DROP TYPE IF EXISTS report_status, question_source, vault_status, payment_status, attempt_status, exam_mode, user_status, user_role;
