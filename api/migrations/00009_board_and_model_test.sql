-- +goose Up
-- The real preliminary: 200 questions, 200 marks, two hours. Part of Pro.
INSERT INTO exam_configs (mode, title, question_count, duration_seconds, free_daily_limit, pro_daily_limit)
    VALUES ('model_test', 'BCS Model Test', 200, 7200, 0, NULL);

-- Past BCS practice becomes generous: five timed sets a day on Free. Only the old default
-- changes, so a number that an admin has set stays.
UPDATE exam_configs SET free_daily_limit = 5, updated_at = now() WHERE mode = 'past_bcs' AND free_daily_limit = 1;

-- The leaderboard shows a first name and an initial. Every learner can leave it.
ALTER TABLE users ADD COLUMN on_board BOOLEAN NOT NULL DEFAULT true;

-- The leaderboard reads the finished exams of one week or month.
CREATE INDEX idx_attempts_finished ON attempts (submitted_at) WHERE status <> 'in_progress';

-- +goose Down
DROP INDEX idx_attempts_finished;
ALTER TABLE users DROP COLUMN on_board;
UPDATE exam_configs SET free_daily_limit = 1, updated_at = now() WHERE mode = 'past_bcs' AND free_daily_limit = 5;
DELETE FROM attempts WHERE mode = 'model_test';
DELETE FROM exam_configs WHERE mode = 'model_test';
