-- +goose Up
ALTER TABLE challenges ADD COLUMN topic_ids integer[];

-- +goose Down
ALTER TABLE challenges DROP COLUMN topic_ids;
