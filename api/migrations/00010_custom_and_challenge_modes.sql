-- +goose NO TRANSACTION
-- +goose Up
-- PostgreSQL cannot use a new enum value in the transaction that adds it, so this step stands alone.
ALTER TYPE exam_mode ADD VALUE IF NOT EXISTS 'custom';
ALTER TYPE exam_mode ADD VALUE IF NOT EXISTS 'challenge';

-- +goose Down
-- PostgreSQL cannot remove an enum value. An unused one does no harm.
SELECT 1;
