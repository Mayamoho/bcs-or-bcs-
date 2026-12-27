// Package billing owns plans, partner codes, payments and subscriptions.
package billing

import "time"

// Quote is a price that has been worked out for one checkout.
type Quote struct {
	ListPrice  int `json:"list_price_bdt"`
	Discount   int `json:"discount_bdt"`
	Amount     int `json:"amount_bdt"`
	Commission int `json:"-"` // what the partner earns; not shown to the learner
}

// PriceFor applies a discount and a commission to a list price in whole taka.
// The discount is rounded down, so the learner never pays less than intended.
// The commission is a share of what was really paid.
func PriceFor(listPrice, percentOff, commissionPercent int) Quote {
	discount := listPrice * percentOff / 100
	amount := listPrice - discount
	return Quote{ListPrice: listPrice, Discount: discount, Amount: amount, Commission: amount * commissionPercent / 100}
}

// Period returns the start and end of a new subscription. When the learner still
// has time left, the new period begins at its end and no paid day is lost.
func Period(now time.Time, currentEnd *time.Time, days int) (start, end time.Time) {
	start = now
	if currentEnd != nil && currentEnd.After(now) {
		start = *currentEnd
	}
	return start, start.AddDate(0, 0, days)
}

// Usable says whether a partner code can be redeemed now, and if not, why.
func (c Coupon) Usable(now time.Time) (bool, string) {
	switch {
	case !c.IsActive:
		return false, "This code is not active."
	case c.ExpiresAt != nil && now.After(*c.ExpiresAt):
		return false, "This code has expired."
	case c.MaxRedemptions != nil && c.RedeemedCount >= *c.MaxRedemptions:
		return false, "This code has been used up."
	}
	return true, ""
}
