-- +goose Up
-- A larger Free plan. Only the old default values change, so numbers an admin has set stay.
UPDATE exam_configs SET free_daily_limit = 1, updated_at = now() WHERE mode = 'full_mock' AND free_daily_limit = 0;
UPDATE exam_configs SET free_daily_limit = 3, updated_at = now() WHERE mode = 'quick_run' AND free_daily_limit = 1;
UPDATE exam_configs SET free_daily_limit = 5, updated_at = now() WHERE mode = 'daily_practice' AND free_daily_limit = 2;

-- +goose Down
UPDATE exam_configs SET free_daily_limit = 0, updated_at = now() WHERE mode = 'full_mock' AND free_daily_limit = 1;
UPDATE exam_configs SET free_daily_limit = 1, updated_at = now() WHERE mode = 'quick_run' AND free_daily_limit = 3;
UPDATE exam_configs SET free_daily_limit = 2, updated_at = now() WHERE mode = 'daily_practice' AND free_daily_limit = 5;
