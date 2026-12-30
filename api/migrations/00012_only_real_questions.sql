-- +goose Up
-- Retire the old filler questions without breaking historical exam results.
-- Record only the rows changed here. A rollback must respect earlier admin deletions.
CREATE TABLE retired_sample_questions AS
WITH retired AS (
    UPDATE questions SET deleted_at = now()
    WHERE source = 'sample' AND deleted_at IS NULL
    RETURNING id, deleted_at
)
SELECT id, deleted_at FROM retired;

UPDATE exam_configs SET title = 'Custom Quiz', updated_at = now()
WHERE mode = 'custom' AND title = 'My Quiz';

-- +goose Down
UPDATE questions q SET deleted_at = NULL
FROM retired_sample_questions r
WHERE q.id = r.id AND q.deleted_at = r.deleted_at AND q.source = 'sample';
DROP TABLE retired_sample_questions;
UPDATE exam_configs SET title = 'My Quiz', updated_at = now()
WHERE mode = 'custom' AND title = 'Custom Quiz';
