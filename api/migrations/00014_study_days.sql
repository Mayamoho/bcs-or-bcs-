-- +goose Up
-- One entry per question per Dhaka day. No selected answer or score is stored.
CREATE TABLE study_reads (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    studied_on DATE NOT NULL,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, studied_on, question_id)
);

-- +goose Down
DROP TABLE study_reads;
