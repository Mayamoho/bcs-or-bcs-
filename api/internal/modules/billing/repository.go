package billing

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Plan is a Pro offer.
type Plan struct {
	Code          string `json:"code"`
	Name          string `json:"name"`
	PriceBDT      int    `json:"price_bdt"`
	DurationDays  int    `json:"duration_days"`
	IsHighlighted bool   `json:"is_highlighted"`
	IsActive      bool   `json:"is_active"`
	SortOrder     int    `json:"sort_order"`
}

// Coupon is a partner code.
type Coupon struct {
	Code              string     `json:"code"`
	PartnerName       string     `json:"partner_name"`
	PercentOff        int        `json:"percent_off"`
	CommissionPercent int        `json:"commission_percent"`
	MaxRedemptions    *int       `json:"max_redemptions"`
	RedeemedCount     int        `json:"redeemed_count"`
	ExpiresAt         *time.Time `json:"expires_at"`
	IsActive          bool       `json:"is_active"`
}

// Payment is one checkout.
type Payment struct {
	ID            uuid.UUID  `json:"id"`
	UserID        uuid.UUID  `json:"-"`
	PlanCode      string     `json:"plan_code"`
	PlanName      string     `json:"plan_name"`
	CouponCode    *string    `json:"coupon_code"`
	ListPriceBDT  int        `json:"list_price_bdt"`
	DiscountBDT   int        `json:"discount_bdt"`
	AmountBDT     int        `json:"amount_bdt"`
	CommissionBDT int        `json:"-"`
	DurationDays  int        `json:"duration_days"`
	Method        string     `json:"method"`
	Status        string     `json:"status"`
	CreatedAt     time.Time  `json:"created_at"`
	CompletedAt   *time.Time `json:"completed_at"`
}

// Subscription is a period of Pro access.
type Subscription struct {
	ID       uuid.UUID `json:"id"`
	PlanCode string    `json:"plan_code"`
	PlanName string    `json:"plan_name"`
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
}

// AdminSubscription adds the learner for the admin screen.
type AdminSubscription struct {
	Subscription
	UserName  string     `json:"user_name"`
	UserEmail string     `json:"user_email"`
	AmountBDT *int       `json:"amount_bdt"` // null when an admin granted it
	RevokedAt *time.Time `json:"revoked_at"`
}

// listPlans reads all plans in the order of the price page.
func listPlans(ctx context.Context, q database.Querier) ([]Plan, error) {
	rows, err := q.Query(ctx, `SELECT code, name, price_bdt, duration_days, is_highlighted, is_active, sort_order
		FROM plans ORDER BY sort_order, price_bdt`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Plan])
}

// updatePlan changes a plan. Subscriptions that were sold already stay as they are.
func updatePlan(ctx context.Context, q database.Querier, p Plan) (int64, error) {
	tag, err := q.Exec(ctx, `UPDATE plans SET name = $2, price_bdt = $3, duration_days = $4, is_highlighted = $5, is_active = $6
		WHERE code = $1`, p.Code, p.Name, p.PriceBDT, p.DurationDays, p.IsHighlighted, p.IsActive)
	return tag.RowsAffected(), err
}

const couponColumns = `code, partner_name, percent_off, commission_percent, max_redemptions, redeemed_count, expires_at, is_active`

// getCoupon reads one partner code, or returns "no rows" when it does not exist.
func getCoupon(ctx context.Context, q database.Querier, code string) (Coupon, error) {
	rows, err := q.Query(ctx, `SELECT `+couponColumns+` FROM coupons WHERE code = $1`, code)
	if err != nil {
		return Coupon{}, err
	}
	return pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Coupon])
}

// listCoupons reads all partner codes, the newest first.
func listCoupons(ctx context.Context, q database.Querier) ([]Coupon, error) {
	rows, err := q.Query(ctx, `SELECT `+couponColumns+` FROM coupons ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Coupon])
}

// saveCoupon adds a code or updates it. The redemption count is never overwritten.
func saveCoupon(ctx context.Context, q database.Querier, c Coupon) error {
	_, err := q.Exec(ctx, `INSERT INTO coupons (code, partner_name, percent_off, commission_percent, max_redemptions, expires_at, is_active)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (code) DO UPDATE SET partner_name = EXCLUDED.partner_name, percent_off = EXCLUDED.percent_off,
			commission_percent = EXCLUDED.commission_percent, max_redemptions = EXCLUDED.max_redemptions,
			expires_at = EXCLUDED.expires_at, is_active = EXCLUDED.is_active`,
		c.Code, c.PartnerName, c.PercentOff, c.CommissionPercent, c.MaxRedemptions, c.ExpiresAt, c.IsActive)
	return err
}

// redeemCoupon adds one use, but only while the code is still valid. Checking and
// counting in one statement means parallel payments cannot pass the limit.
func redeemCoupon(ctx context.Context, q database.Querier, code string) (bool, error) {
	tag, err := q.Exec(ctx, `UPDATE coupons SET redeemed_count = redeemed_count + 1
		WHERE code = $1 AND is_active AND (expires_at IS NULL OR expires_at > now())
			AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)`, code)
	return tag.RowsAffected() == 1, err
}

const paymentSelect = `SELECT p.id, p.user_id, p.plan_code, pl.name, p.coupon_code, p.list_price_bdt, p.discount_bdt, p.amount_bdt,
	p.commission_bdt, p.duration_days, p.method, p.status::text, p.created_at, p.completed_at
	FROM payments p JOIN plans pl ON pl.code = p.plan_code `

// insertPayment stores a pending payment. When the same key was used before, no
// row is added and the caller reads the first one.
func insertPayment(ctx context.Context, q database.Querier, p Payment, gateway, key string) (uuid.UUID, error) {
	var id uuid.UUID
	err := q.QueryRow(ctx, `INSERT INTO payments (user_id, plan_code, coupon_code, list_price_bdt, discount_bdt, amount_bdt,
			commission_bdt, duration_days, gateway, method, idempotency_key)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING id`,
		p.UserID, p.PlanCode, p.CouponCode, p.ListPriceBDT, p.DiscountBDT, p.AmountBDT, p.CommissionBDT, p.DurationDays, gateway, p.Method, key).Scan(&id)
	if database.IsNoRows(err) {
		err = q.QueryRow(ctx, `SELECT id FROM payments WHERE user_id = $1 AND idempotency_key = $2`, p.UserID, key).Scan(&id)
	}
	return id, err
}

// getPayment reads a payment of this user. With lock, nobody else can change it until we are done.
func getPayment(ctx context.Context, q database.Querier, userID, id uuid.UUID, lock bool) (Payment, error) {
	sql := paymentSelect + `WHERE p.id = $1 AND p.user_id = $2` // the owner check is part of the query
	if lock {
		sql += ` FOR UPDATE OF p`
	}
	rows, err := q.Query(ctx, sql, id, userID)
	if err != nil {
		return Payment{}, err
	}
	return pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Payment])
}

// listPayments reads the last 50 orders of a user.
func listPayments(ctx context.Context, q database.Querier, userID uuid.UUID) ([]Payment, error) {
	rows, err := q.Query(ctx, paymentSelect+`WHERE p.user_id = $1 ORDER BY p.created_at DESC LIMIT 50`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Payment])
}

// finishPayment stores how the payment ended.
func finishPayment(ctx context.Context, q database.Querier, id uuid.UUID, status string) error {
	_, err := q.Exec(ctx, `UPDATE payments SET status = $2::payment_status, completed_at = now() WHERE id = $1`, id, status)
	return err
}

// lockUser makes payments of one learner run one after another, so two renewals
// cannot both start at the same end date.
func lockUser(ctx context.Context, q database.Querier, id uuid.UUID) error {
	var one int
	return q.QueryRow(ctx, `SELECT 1 FROM users WHERE id = $1 FOR UPDATE`, id).Scan(&one)
}

// proUntil returns the end of the current Pro time, or nil when there is none.
func proUntil(ctx context.Context, q database.Querier, userID uuid.UUID) (*time.Time, error) {
	var end *time.Time
	err := q.QueryRow(ctx, `SELECT max(ends_at) FROM subscriptions WHERE user_id = $1 AND revoked_at IS NULL AND ends_at > now()
		AND EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = $1 AND s.revoked_at IS NULL AND s.starts_at <= now() AND s.ends_at > now())`,
		userID).Scan(&end)
	return end, err
}

// insertSubscription adds a period of Pro. paymentID is nil when staff gave it for free.
func insertSubscription(ctx context.Context, q database.Querier, userID uuid.UUID, paymentID *uuid.UUID, plan string, start, end time.Time) error {
	_, err := q.Exec(ctx, `INSERT INTO subscriptions (user_id, payment_id, plan_code, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5)`,
		userID, paymentID, plan, start, end)
	return err
}

// revokeSubscriptions ends Pro now. The rows stay in the database for the records.
func revokeSubscriptions(ctx context.Context, q database.Querier, userID uuid.UUID) error {
	_, err := q.Exec(ctx, `UPDATE subscriptions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL AND ends_at > now()`, userID)
	return err
}

// listSubscriptions reads the last 20 periods of a user.
func listSubscriptions(ctx context.Context, q database.Querier, userID uuid.UUID) ([]Subscription, error) {
	rows, err := q.Query(ctx, `SELECT s.id, s.plan_code, p.name, s.starts_at, s.ends_at FROM subscriptions s JOIN plans p ON p.code = s.plan_code
		WHERE s.user_id = $1 AND s.revoked_at IS NULL ORDER BY s.starts_at DESC LIMIT 20`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Subscription])
}

// adminSubscriptions reads one page of all subscriptions with buyer and amount.
func adminSubscriptions(ctx context.Context, q database.Querier, p httpx.Page) ([]AdminSubscription, int, error) {
	var total int
	if err := q.QueryRow(ctx, `SELECT count(*) FROM subscriptions`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT s.id, s.plan_code, p.name, s.starts_at, s.ends_at, u.name, u.email, pay.amount_bdt, s.revoked_at
		FROM subscriptions s JOIN plans p ON p.code = s.plan_code JOIN users u ON u.id = s.user_id
		LEFT JOIN payments pay ON pay.id = s.payment_id ORDER BY s.created_at DESC, s.id LIMIT $1 OFFSET $2`, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (AdminSubscription, error) {
		var s AdminSubscription
		err := row.Scan(&s.ID, &s.PlanCode, &s.PlanName, &s.StartsAt, &s.EndsAt, &s.UserName, &s.UserEmail, &s.AmountBDT, &s.RevokedAt)
		return s, err
	})
	return list, total, err
}
