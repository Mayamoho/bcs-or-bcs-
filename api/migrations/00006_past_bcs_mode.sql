-- +goose NO TRANSACTION
-- +goose Up
-- PostgreSQL cannot use a new enum value in the transaction that adds it, so this step stands alone.
ALTER TYPE exam_mode ADD VALUE IF NOT EXISTS 'past_bcs';
ALTER TYPE question_source ADD VALUE IF NOT EXISTS 'past';

-- +goose Down
-- PostgreSQL cannot remove an enum value. An unused one does no harm.
SELECT 1;
