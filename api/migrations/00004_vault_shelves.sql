-- +goose Up
-- Topics get a Bangla name, like subjects. The seed command fills the known ones.
ALTER TABLE topics ADD COLUMN name_bn TEXT NOT NULL DEFAULT '';

-- Pages that confirm the answer of a question. People choose them, never the AI.
CREATE TABLE question_sources (
    question_id  BIGINT   NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    position     SMALLINT NOT NULL,
    title        TEXT     NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    publisher    TEXT     NOT NULL DEFAULT '',
    url          TEXT     NOT NULL CHECK (url ~ '^https?://'),   -- never "javascript:" or other tricks
    PRIMARY KEY (question_id, position)
);

-- Questions a learner marked for review. They stay here until the learner removes them.
CREATE TABLE saved_questions (
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    question_id  BIGINT      NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    saved_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);
-- Marks of earlier exams are not lost.
INSERT INTO saved_questions (user_id, question_id, saved_at)
    SELECT a.user_id, aq.question_id, max(a.submitted_at) FROM attempt_questions aq JOIN attempts a ON a.id = aq.attempt_id
    WHERE aq.is_marked AND a.status <> 'in_progress' GROUP BY a.user_id, aq.question_id;

-- +goose Down
DROP TABLE saved_questions, question_sources;
ALTER TABLE topics DROP COLUMN name_bn;
