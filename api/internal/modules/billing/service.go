package billing

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

const plansKey = "billing:plans"

// proKey is the name under which "is this user Pro?" is kept in the cache.
func proKey(id uuid.UUID) string { return "billing:pro:" + id.String() }

// Gateway decides the outcome of a payment. A real provider such as SSLCommerz
// would verify the payment with its own server here.
type Gateway interface {
	Name() string
	// Settle turns what the checkout page sent into a final status.
	Settle(ctx context.Context, p Payment, outcome string) (status string, err error)
}

// SimulatedGateway lets a tester choose the outcome. No money moves.
type SimulatedGateway struct{}

// Name is stored with each payment.
func (SimulatedGateway) Name() string { return "simulated" }

// Settle accepts the three outcomes shown on the test checkout page.
func (SimulatedGateway) Settle(_ context.Context, _ Payment, outcome string) (string, error) {
	if !slices.Contains([]string{"succeeded", "failed", "cancelled"}, outcome) {
		return "", apperr.Validation(map[string]string{"outcome": "Choose succeeded, failed or cancelled."})
	}
	return outcome, nil
}

// Service holds the billing rules.
type Service struct {
	db       *pgxpool.Pool
	cache    cache.Store
	gateway  Gateway
	recorder contracts.Recorder
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, c cache.Store, g Gateway, rec contracts.Recorder) *Service {
	return &Service{db: db, cache: c, gateway: g, recorder: rec}
}

// Plans returns the offers that can be bought now.
func (s *Service) Plans(ctx context.Context) ([]Plan, error) {
	all, err := s.AllPlans(ctx)
	return slices.DeleteFunc(slices.Clone(all), func(p Plan) bool { return !p.IsActive }), err
}

// AllPlans also returns hidden offers, for admins.
func (s *Service) AllPlans(ctx context.Context) ([]Plan, error) {
	return cache.Remember(ctx, s.cache, plansKey, 10*time.Minute, func(ctx context.Context) ([]Plan, error) {
		return listPlans(ctx, s.db)
	})
}

// ProUntil returns when Pro access ends, or nil on the Free plan.
func (s *Service) ProUntil(ctx context.Context, userID uuid.UUID) (*time.Time, error) {
	end, err := cache.Remember(ctx, s.cache, proKey(userID), 30*time.Second, func(ctx context.Context) (*time.Time, error) {
		return proUntil(ctx, s.db, userID)
	})
	// The end time is checked on every call, so a cached value cannot outlive it.
	if err != nil || end == nil || time.Now().After(*end) {
		return nil, err
	}
	return end, nil
}

// IsPro answers the only billing question other modules ask.
func (s *Service) IsPro(ctx context.Context, userID uuid.UUID) (bool, error) {
	end, err := s.ProUntil(ctx, userID)
	return end != nil, err
}

// Status is the subscription part of the profile page.
type Status struct {
	IsPro         bool           `json:"is_pro"`
	ProUntil      *time.Time     `json:"pro_until"`
	Subscriptions []Subscription `json:"subscriptions"`
	Payments      []Payment      `json:"payments"`
}

// Status returns the plan, the periods and the payments of a learner.
func (s *Service) Status(ctx context.Context, userID uuid.UUID) (Status, error) {
	end, err := s.ProUntil(ctx, userID)
	if err != nil {
		return Status{}, err
	}
	subs, err := listSubscriptions(ctx, s.db, userID)
	if err != nil {
		return Status{}, err
	}
	pays, err := listPayments(ctx, s.db, userID)
	return Status{IsPro: end != nil, ProUntil: end, Subscriptions: subs, Payments: pays}, err
}

// CheckoutInput is what the learner chose. It has no price on purpose.
type CheckoutInput struct {
	PlanCode       string `json:"plan_code"`
	Method         string `json:"method"`
	CouponCode     string `json:"coupon_code"`
	IdempotencyKey string `json:"idempotency_key"`
}

// Preview works out a price without creating a payment.
func (s *Service) Preview(ctx context.Context, planCode, couponCode string) (Quote, error) {
	plan, err := s.buyable(ctx, planCode)
	if err != nil {
		return Quote{}, err
	}
	quote, _, err := s.quote(ctx, plan, couponCode)
	return quote, err
}

// Checkout creates a pending payment at the price stored on the server.
func (s *Service) Checkout(ctx context.Context, userID uuid.UUID, in CheckoutInput) (Payment, error) {
	fields := map[string]string{}
	if !slices.Contains([]string{"bkash", "nagad", "card"}, in.Method) {
		fields["method"] = "Choose bKash, Nagad or card."
	}
	if len(in.IdempotencyKey) < 8 || len(in.IdempotencyKey) > 80 {
		fields["idempotency_key"] = "This request has no valid key. Please reload the page."
	}
	if len(fields) > 0 {
		return Payment{}, apperr.Validation(fields)
	}
	plan, err := s.buyable(ctx, in.PlanCode)
	if err != nil {
		return Payment{}, err
	}
	quote, coupon, err := s.quote(ctx, plan, in.CouponCode)
	if err != nil {
		return Payment{}, err
	}
	// Price and duration are copied, so a later plan change does not affect this payment.
	id, err := insertPayment(ctx, s.db, Payment{UserID: userID, PlanCode: plan.Code, CouponCode: coupon,
		ListPriceBDT: quote.ListPrice, DiscountBDT: quote.Discount, AmountBDT: quote.Amount, CommissionBDT: quote.Commission,
		DurationDays: plan.DurationDays, Method: in.Method}, s.gateway.Name(), in.IdempotencyKey)
	if err != nil {
		return Payment{}, err
	}
	s.recorder.Event(ctx, userID, "checkout_started", plan.Code)
	return getPayment(ctx, s.db, userID, id, false)
}

// Payment returns one payment of the learner.
func (s *Service) Payment(ctx context.Context, userID, id uuid.UUID) (Payment, error) {
	p, err := getPayment(ctx, s.db, userID, id, false)
	if database.IsNoRows(err) {
		return p, apperr.NotFound("This payment")
	}
	return p, err
}

// Complete settles a payment and, on success, starts the subscription. Calling it
// again returns the first result.
func (s *Service) Complete(ctx context.Context, userID, id uuid.UUID, outcome string) (Payment, error) {
	var pay Payment
	var changed bool
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) (err error) {
		if err = lockUser(ctx, tx, userID); err != nil {
			return err
		}
		pay, err = getPayment(ctx, tx, userID, id, true)
		if database.IsNoRows(err) {
			return apperr.NotFound("This payment")
		}
		if err != nil || pay.Status != "pending" {
			return err // already settled: keep the first result
		}
		status, err := s.gateway.Settle(ctx, pay, outcome)
		if err != nil {
			return err
		}
		if status == "succeeded" {
			if err := s.activate(ctx, tx, pay); err != nil {
				return err
			}
		}
		if err := finishPayment(ctx, tx, pay.ID, status); err != nil {
			return err
		}
		changed = true
		pay, err = getPayment(ctx, tx, userID, id, false) // read the final row
		return err
	})
	if err != nil {
		return Payment{}, err
	}
	if changed && pay.Status == "succeeded" {
		s.cache.Delete(ctx, proKey(userID)) // Pro starts now, not when the cache expires
		s.recorder.Event(ctx, userID, "paid", pay.PlanCode)
	}
	return pay, nil
}

// activate uses the partner code and adds the paid period.
func (s *Service) activate(ctx context.Context, tx pgx.Tx, pay Payment) error {
	if pay.CouponCode != nil {
		ok, err := redeemCoupon(ctx, tx, *pay.CouponCode)
		if err != nil {
			return err
		}
		if !ok { // the last use was taken after this checkout began
			return apperr.Conflict("COUPON_UNAVAILABLE", "This partner code is no longer available. Please start the checkout again.")
		}
	}
	current, err := proUntil(ctx, tx, pay.UserID)
	if err != nil {
		return err
	}
	start, end := Period(time.Now(), current, pay.DurationDays)
	return insertSubscription(ctx, tx, pay.UserID, &pay.ID, pay.PlanCode, start, end)
}

// buyable finds an active plan. It reads the database, not the cache, because a
// price must be right at checkout.
func (s *Service) buyable(ctx context.Context, code string) (Plan, error) {
	plans, err := listPlans(ctx, s.db)
	if err != nil {
		return Plan{}, err
	}
	i := slices.IndexFunc(plans, func(p Plan) bool { return p.Code == code && p.IsActive })
	if i < 0 {
		return Plan{}, apperr.Validation(map[string]string{"plan_code": "This plan is not available."})
	}
	return plans[i], nil
}

// quote applies an optional partner code.
func (s *Service) quote(ctx context.Context, plan Plan, code string) (Quote, *string, error) {
	code = strings.ToUpper(strings.TrimSpace(code))
	if code == "" {
		return PriceFor(plan.PriceBDT, 0, 0), nil, nil
	}
	coupon, err := getCoupon(ctx, s.db, code)
	if database.IsNoRows(err) {
		return Quote{}, nil, apperr.Validation(map[string]string{"coupon_code": "We do not know this code."})
	}
	if err != nil {
		return Quote{}, nil, err
	}
	if ok, why := coupon.Usable(time.Now()); !ok {
		return Quote{}, nil, apperr.Validation(map[string]string{"coupon_code": why})
	}
	return PriceFor(plan.PriceBDT, coupon.PercentOff, coupon.CommissionPercent), &coupon.Code, nil
}

// ---------- admin ----------

// SavePlan changes an existing plan.
func (s *Service) SavePlan(ctx context.Context, actor uuid.UUID, p Plan) (Plan, error) {
	fields := map[string]string{}
	p.Name = strings.TrimSpace(p.Name)
	if p.Name == "" || len(p.Name) > 100 {
		fields["name"] = "Enter a plan name."
	}
	if p.PriceBDT < 0 || p.PriceBDT > 100000 {
		fields["price_bdt"] = "Enter a price from 0 to 100,000."
	}
	if p.DurationDays < 1 || p.DurationDays > 1095 {
		fields["duration_days"] = "Enter 1 to 1,095 days."
	}
	if len(fields) > 0 {
		return p, apperr.Validation(fields)
	}
	n, err := updatePlan(ctx, s.db, p)
	if err != nil {
		return p, err
	}
	if n == 0 {
		return p, apperr.NotFound("This plan")
	}
	s.cache.Delete(ctx, plansKey)
	s.recorder.Audit(ctx, actor, "update", "plan", p.Code)
	return p, nil
}

var couponPattern = regexp.MustCompile(`^[A-Z0-9]{3,24}$`)

// SaveCoupon adds or changes a partner code.
func (s *Service) SaveCoupon(ctx context.Context, actor uuid.UUID, c Coupon) (Coupon, error) {
	c.Code, c.PartnerName = strings.ToUpper(strings.TrimSpace(c.Code)), strings.TrimSpace(c.PartnerName)
	fields := map[string]string{}
	if !couponPattern.MatchString(c.Code) {
		fields["code"] = "Use 3 to 24 letters and numbers."
	}
	if c.PartnerName == "" {
		fields["partner_name"] = "Enter the partner's name."
	}
	if c.PercentOff < 1 || c.PercentOff > 90 {
		fields["percent_off"] = "Enter 1 to 90."
	}
	if c.CommissionPercent < 0 || c.CommissionPercent > 50 {
		fields["commission_percent"] = "Enter 0 to 50."
	}
	if c.MaxRedemptions != nil && *c.MaxRedemptions < 1 {
		fields["max_redemptions"] = "Enter at least 1, or leave it empty."
	}
	// The limit cannot go below what was already used.
	if old, err := getCoupon(ctx, s.db, c.Code); err == nil && c.MaxRedemptions != nil && *c.MaxRedemptions < old.RedeemedCount {
		fields["max_redemptions"] = "This code was already used more often than that."
	}
	if len(fields) > 0 {
		return c, apperr.Validation(fields)
	}
	if err := saveCoupon(ctx, s.db, c); err != nil {
		return c, err
	}
	s.recorder.Audit(ctx, actor, "save", "coupon", c.Code)
	return getCoupon(ctx, s.db, c.Code)
}

// Coupons lists all partner codes.
func (s *Service) Coupons(ctx context.Context) ([]Coupon, error) { return listCoupons(ctx, s.db) }

// Subscriptions lists all periods for admins.
func (s *Service) Subscriptions(ctx context.Context, p httpx.Page) (httpx.List[AdminSubscription], error) {
	items, total, err := adminSubscriptions(ctx, s.db, p)
	return httpx.NewList(items, total, p), err
}

// Grant gives Pro time without a payment, or takes all Pro time away when days is 0.
func (s *Service) Grant(ctx context.Context, actor, userID uuid.UUID, days int) error {
	if days < 0 || days > 1095 {
		return apperr.Validation(map[string]string{"days": "Enter 0 to 1,095 days."})
	}
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		if err := lockUser(ctx, tx, userID); err != nil {
			return err
		}
		if days == 0 {
			return revokeSubscriptions(ctx, tx, userID)
		}
		current, err := proUntil(ctx, tx, userID)
		if err != nil {
			return err
		}
		start, end := Period(time.Now(), current, days)
		var plan string // the plan with the most similar length gives the period its name
		if err := tx.QueryRow(ctx, `SELECT code FROM plans ORDER BY abs(duration_days - $1) LIMIT 1`, days).Scan(&plan); err != nil {
			return err
		}
		return insertSubscription(ctx, tx, userID, nil, plan, start, end)
	})
	if database.IsNoRows(err) {
		return apperr.NotFound("This user")
	}
	if err != nil {
		return err
	}
	s.cache.Delete(ctx, proKey(userID))
	s.recorder.Audit(ctx, actor, fmt.Sprintf("grant_days:%d", days), "subscription", userID.String())
	return nil
}
