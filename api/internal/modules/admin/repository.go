// Package admin owns settings, the audit log, product events and revenue numbers.
package admin

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Setting is one number an admin can change.
type Setting struct {
	Key         string `json:"key"`
	Value       int    `json:"value"`
	Description string `json:"description"`
}

// AuditRow is one recorded change.
type AuditRow struct {
	ID        int64     `json:"id"`
	Actor     string    `json:"actor"`
	Action    string    `json:"action"`
	Entity    string    `json:"entity"`
	EntityID  string    `json:"entity_id"`
	CreatedAt time.Time `json:"created_at"`
}

// Totals are the numbers at the top of the dashboard.
type Totals struct {
	Users          int     `json:"users"`
	NewUsers7d     int     `json:"new_users_7d"`
	ActivePro      int     `json:"active_pro"`
	RevenueBDT     int     `json:"revenue_bdt"`
	Revenue30dBDT  int     `json:"revenue_30d_bdt"`
	ExamsFinished  int     `json:"exams_finished"`
	ExamsToday     int     `json:"exams_today"`
	AveragePercent float64 `json:"average_percent"`
	Questions      int     `json:"questions"`
	OpenReports    int     `json:"open_reports"`
}

// Day is one point of the 14-day chart.
type Day struct {
	Date       string `json:"date"`
	SignUps    int    `json:"sign_ups"`
	Exams      int    `json:"exams"`
	RevenueBDT int    `json:"revenue_bdt"`
}

// PartnerSales is what one partner code brought in.
type PartnerSales struct {
	Code          string `json:"code"`
	PartnerName   string `json:"partner_name"`
	Sales         int    `json:"sales"`
	RevenueBDT    int    `json:"revenue_bdt"`
	CommissionBDT int    `json:"commission_bdt"`
}

// FunnelStep counts learners who reached one step.
type FunnelStep struct {
	Name  string `json:"name"`
	Users int    `json:"users"`
}

// listSettings reads all single settings, such as the AI requests per day.
func listSettings(ctx context.Context, q database.Querier) ([]Setting, error) {
	rows, err := q.Query(ctx, `SELECT key, value, description FROM app_settings ORDER BY key`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Setting])
}

// updateSetting changes one setting. 0 changed rows mean that the key does not exist.
func updateSetting(ctx context.Context, q database.Querier, key string, value int) (int64, error) {
	tag, err := q.Exec(ctx, `UPDATE app_settings SET value = $2 WHERE key = $1`, key, value)
	return tag.RowsAffected(), err
}

// insertEvent notes a step of a learner on the way to a payment, for the funnel.
func insertEvent(ctx context.Context, q database.Querier, userID uuid.UUID, name, detail string) error {
	_, err := q.Exec(ctx, `INSERT INTO product_events (user_id, name, detail) VALUES ($1, $2, $3)`, userID, name, detail)
	return err
}

// insertAudit adds a line to the change log.
func insertAudit(ctx context.Context, q database.Querier, actor uuid.UUID, action, entity, id string) error {
	_, err := q.Exec(ctx, `INSERT INTO audit_log (actor_id, action, entity, entity_id) VALUES ($1, $2, $3, $4)`, actor, action, entity, id)
	return err
}

// listAudit reads one page of the change log, the newest line first.
func listAudit(ctx context.Context, q database.Querier, p httpx.Page) ([]AuditRow, int, error) {
	var total int
	if err := q.QueryRow(ctx, `SELECT count(*) FROM audit_log`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT a.id, COALESCE(u.name, 'System'), a.action, a.entity, a.entity_id, a.created_at
		FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT $1 OFFSET $2`, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[AuditRow])
	return list, total, err
}

// totals reads all dashboard numbers in one round trip.
func totals(ctx context.Context, q database.Querier) (Totals, error) {
	var t Totals
	err := q.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM users),
		(SELECT count(*) FROM users WHERE created_at > now() - interval '7 days'),
		(SELECT count(DISTINCT user_id) FROM subscriptions WHERE revoked_at IS NULL AND starts_at <= now() AND ends_at > now()),
		(SELECT COALESCE(sum(amount_bdt), 0) FROM payments WHERE status = 'succeeded'),
		(SELECT COALESCE(sum(amount_bdt), 0) FROM payments WHERE status = 'succeeded' AND completed_at > now() - interval '30 days'),
		(SELECT count(*) FROM attempts WHERE status <> 'in_progress'),
		(SELECT count(*) FROM attempts WHERE started_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka'),
		(SELECT COALESCE(avg(percentage), 0)::float8 FROM attempts WHERE status <> 'in_progress' AND mode <> 'vault_retry'), -- retries repeat known questions
		(SELECT count(*) FROM questions WHERE deleted_at IS NULL),
		(SELECT count(*) FROM question_reports WHERE status = 'open')`).
		Scan(&t.Users, &t.NewUsers7d, &t.ActivePro, &t.RevenueBDT, &t.Revenue30dBDT, &t.ExamsFinished, &t.ExamsToday,
			&t.AveragePercent, &t.Questions, &t.OpenReports)
	return t, err
}

// lastDays returns 14 rows, also for days on which nothing happened.
func lastDays(ctx context.Context, q database.Querier) ([]Day, error) {
	rows, err := q.Query(ctx, `WITH days AS (
			SELECT generate_series((now() AT TIME ZONE 'Asia/Dhaka')::date - 13, (now() AT TIME ZONE 'Asia/Dhaka')::date, interval '1 day')::date AS d)
		SELECT to_char(d, 'YYYY-MM-DD'),
			(SELECT count(*) FROM users WHERE (created_at AT TIME ZONE 'Asia/Dhaka')::date = d),
			(SELECT count(*) FROM attempts WHERE status <> 'in_progress' AND (submitted_at AT TIME ZONE 'Asia/Dhaka')::date = d),
			(SELECT COALESCE(sum(amount_bdt), 0) FROM payments WHERE status = 'succeeded' AND (completed_at AT TIME ZONE 'Asia/Dhaka')::date = d)
		FROM days ORDER BY d`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Day])
}

// partnerSales adds up the paid orders of each partner code.
func partnerSales(ctx context.Context, q database.Querier) ([]PartnerSales, error) {
	rows, err := q.Query(ctx, `SELECT c.code, c.partner_name, count(p.id), COALESCE(sum(p.amount_bdt), 0), COALESCE(sum(p.commission_bdt), 0)
		FROM coupons c LEFT JOIN payments p ON p.coupon_code = c.code AND p.status = 'succeeded'
		GROUP BY c.code ORDER BY 4 DESC, c.code LIMIT 50`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[PartnerSales])
}

// funnel counts each learner once per step, however often the event happened.
// Step 1 counts the accounts themselves, because the seed command creates learners without a sign-up event.
func funnel(ctx context.Context, q database.Querier) ([]FunnelStep, error) {
	rows, err := q.Query(ctx, `SELECT s.name,
			CASE s.name WHEN 'signed_up' THEN (SELECT count(*) FROM users WHERE role = 'learner') ELSE count(DISTINCT e.user_id) END
		FROM unnest(ARRAY['signed_up', 'exam_finished', 'limit_reached', 'checkout_started', 'paid']) WITH ORDINALITY AS s(name, n)
		LEFT JOIN product_events e ON e.name = s.name GROUP BY s.name, s.n ORDER BY s.n`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[FunnelStep])
}
