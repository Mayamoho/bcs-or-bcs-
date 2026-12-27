-- +goose Up
-- Each stored answer remembers which version of our instructions it was written with.
-- The API uses only answers of the current version (rulesVersion in gemini.go) and
-- replaces older ones, so new instructions take effect without deleting anything.
ALTER TABLE ai_explanations ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE ai_strategies ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

-- +goose Down
ALTER TABLE ai_strategies DROP COLUMN version;
ALTER TABLE ai_explanations DROP COLUMN version;
