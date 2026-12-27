-- +goose Up
-- The instructions for Gemini have changed. Stored answers are only a cache: they are
-- removed here and written again, with the new instructions, when a learner asks.
DELETE FROM ai_explanations;
DELETE FROM ai_strategies;

-- +goose Down
SELECT 1; -- nothing to undo, the answers come back by themselves
