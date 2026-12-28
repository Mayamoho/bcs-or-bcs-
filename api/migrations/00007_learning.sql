-- +goose Up
-- The BCS exam in which a fact was asked, for example 46. NULL = not from a past exam.
ALTER TABLE questions ADD COLUMN bcs_no SMALLINT CHECK (bcs_no BETWEEN 10 AND 99);
CREATE INDEX idx_questions_bcs ON questions (bcs_no) WHERE bcs_no IS NOT NULL AND deleted_at IS NULL;

-- Practice with past BCS questions: 36 seconds each, like in the real exam.
INSERT INTO exam_configs (mode, title, question_count, duration_seconds, free_daily_limit, pro_daily_limit)
    VALUES ('past_bcs', 'Past BCS Practice', 20, 720, 1, NULL);  -- one a day on Free

-- What the coach needs to know about a learner's plans.
ALTER TABLE users
    ADD COLUMN exam_date     DATE,                                                             -- NULL = not known yet
    ADD COLUMN daily_minutes SMALLINT NOT NULL DEFAULT 60  CHECK (daily_minutes BETWEEN 15 AND 600),
    ADD COLUMN target_score  SMALLINT NOT NULL DEFAULT 120 CHECK (target_score BETWEEN 40 AND 200);

-- Flashcards in five boxes (the Leitner system). A known card moves one box up and comes
-- back later, an unknown card starts again in box 1.
CREATE TABLE flashcards (
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    question_id  BIGINT      NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    box          SMALLINT    NOT NULL DEFAULT 1 CHECK (box BETWEEN 1 AND 5),
    due_on       DATE        NOT NULL,                     -- a day in Dhaka
    reviews      INTEGER     NOT NULL DEFAULT 1,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);
CREATE INDEX idx_flashcards_due ON flashcards (user_id, due_on);

-- How much quick practice somebody did on a day. The Free plan has a limit.
CREATE TABLE quick_usage (
    user_id  UUID    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day      DATE    NOT NULL,
    cards    INTEGER NOT NULL DEFAULT 0,
    rounds   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

INSERT INTO app_settings (key, value, description) VALUES
    ('cards_free_daily',  20, 'Flashcards a Free learner can review per day'),
    ('rounds_free_daily', 5,  'Quick games a Free learner can play per day');

-- +goose Down
DELETE FROM app_settings WHERE key IN ('cards_free_daily', 'rounds_free_daily');
DROP TABLE quick_usage, flashcards;
ALTER TABLE users DROP COLUMN exam_date, DROP COLUMN daily_minutes, DROP COLUMN target_score;
DELETE FROM attempts WHERE mode = 'past_bcs';
DELETE FROM exam_configs WHERE mode = 'past_bcs';
ALTER TABLE questions DROP COLUMN bcs_no;
