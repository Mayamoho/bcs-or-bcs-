-- +goose Up
-- A quiz of one's own: 36 seconds each like in the real exam, unless the learner wants another pace.
-- question_count is also the longest quiz on the Free plan.
INSERT INTO exam_configs (mode, title, question_count, duration_seconds, free_daily_limit, pro_daily_limit)
    VALUES ('custom', 'My Quiz', 20, 720, 3, NULL),
           ('challenge', 'Challenge', 10, 360, 5, NULL);

-- An invitation to answer the same questions. The code is the secret part of the link.
CREATE TABLE challenges (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code         TEXT        NOT NULL UNIQUE CHECK (code ~ '^[A-Z2-9]{8}$'),
    created_by   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    subject_id   INTEGER     REFERENCES subjects (id) ON DELETE SET NULL,          -- NULL = all subjects
    question_ids BIGINT[]    NOT NULL CHECK (cardinality(question_ids) BETWEEN 1 AND 200), -- the order counts
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    closes_at    TIMESTAMPTZ NOT NULL                                              -- nobody can start after this
);
CREATE INDEX idx_challenges_creator ON challenges (created_by, created_at DESC);

-- Who plays. The primary key gives everybody one try.
CREATE TABLE challenge_players (
    challenge_id UUID        NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    attempt_id   UUID        NOT NULL UNIQUE REFERENCES attempts (id) ON DELETE CASCADE,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (challenge_id, user_id)
);
CREATE INDEX idx_challenge_players_user ON challenge_players (user_id, joined_at DESC);

-- +goose Down
DROP TABLE challenge_players, challenges;
DELETE FROM attempts WHERE mode IN ('custom', 'challenge');
DELETE FROM exam_configs WHERE mode IN ('custom', 'challenge');
