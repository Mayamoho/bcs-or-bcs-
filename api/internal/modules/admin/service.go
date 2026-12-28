package admin

import (
	"context"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

const settingsKey = "admin:settings"

// Service gives settings and recording to other modules, and numbers to admins.
type Service struct {
	db    *pgxpool.Pool
	cache cache.Store
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, c cache.Store) *Service { return &Service{db: db, cache: c} }

// Settings returns every setting.
func (s *Service) Settings(ctx context.Context) ([]Setting, error) {
	return cache.Remember(ctx, s.cache, settingsKey, 10*time.Minute, func(ctx context.Context) ([]Setting, error) {
		return listSettings(ctx, s.db)
	})
}

// Int returns one setting, or the fallback when it cannot be read.
func (s *Service) Int(ctx context.Context, key string, fallback int) int {
	all, err := s.Settings(ctx)
	if err != nil {
		slog.Warn("could not read settings", "error", err)
	}
	for _, x := range all {
		if x.Key == key {
			return x.Value
		}
	}
	return fallback
}

// Event records a business step. A failure is logged and never stops the learner.
func (s *Service) Event(ctx context.Context, userID uuid.UUID, name, detail string) {
	if err := insertEvent(context.WithoutCancel(ctx), s.db, userID, name, detail); err != nil {
		slog.Warn("could not record event", "name", name, "error", err)
	}
}

// Audit records an admin change.
func (s *Service) Audit(ctx context.Context, actor uuid.UUID, action, entity, id string) {
	if err := insertAudit(context.WithoutCancel(ctx), s.db, actor, action, entity, id); err != nil {
		slog.Error("could not write audit log", "action", action, "entity", entity, "id", id, "error", err)
	}
}

// limits holds the allowed range of each setting.
var limits = map[string][2]int{
	"vault_mastery_target": {1, 10},
	"ai_daily_limit":       {0, 1000},
	"cards_free_daily":     {0, 1000},
	"rounds_free_daily":    {0, 1000},
}

// SetSetting changes one number.
func (s *Service) SetSetting(ctx context.Context, actor uuid.UUID, key string, value int) error {
	bounds, known := limits[key]
	if !known {
		return apperr.NotFound("This setting")
	}
	if value < bounds[0] || value > bounds[1] {
		return apperr.Validation(map[string]string{"value": "This value is outside the allowed range."})
	}
	if _, err := updateSetting(ctx, s.db, key, value); err != nil {
		return err
	}
	s.cache.Delete(ctx, settingsKey) // the next read loads the new value
	s.Audit(ctx, actor, "update", "setting", key)
	return nil
}

// Dashboard is everything the first admin page shows.
type Dashboard struct {
	Totals   Totals         `json:"totals"`
	Days     []Day          `json:"days"`
	Partners []PartnerSales `json:"partners"`
	Funnel   []FunnelStep   `json:"funnel"`
}

// Dashboard collects the numbers. A short cache protects the database when
// several admins keep the page open.
func (s *Service) Dashboard(ctx context.Context) (Dashboard, error) {
	return cache.Remember(ctx, s.cache, "admin:dashboard", 15*time.Second, func(ctx context.Context) (d Dashboard, err error) {
		if d.Totals, err = totals(ctx, s.db); err != nil {
			return d, err
		}
		if d.Days, err = lastDays(ctx, s.db); err != nil {
			return d, err
		}
		if d.Partners, err = partnerSales(ctx, s.db); err != nil {
			return d, err
		}
		d.Funnel, err = funnel(ctx, s.db)
		return d, err
	})
}

// AuditLog returns recent changes.
func (s *Service) AuditLog(ctx context.Context, p httpx.Page) (httpx.List[AuditRow], error) {
	list, total, err := listAudit(ctx, s.db, p)
	return httpx.NewList(list, total, p), err
}
