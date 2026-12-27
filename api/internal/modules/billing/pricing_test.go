package billing

import (
	"testing"
	"time"
)

func TestPriceFor(t *testing.T) {
	cases := []struct {
		price, off, commission int
		want                   Quote
	}{
		{449, 0, 0, Quote{449, 0, 449, 0}},
		{449, 20, 15, Quote{449, 89, 360, 54}}, // 89.8 is rounded down, 15% of 360 is 54
		{39, 90, 50, Quote{39, 35, 4, 2}},
	}
	for _, c := range cases {
		if got := PriceFor(c.price, c.off, c.commission); got != c.want {
			t.Errorf("PriceFor(%d, %d, %d) = %+v, want %+v", c.price, c.off, c.commission, got, c.want)
		}
	}
}

func TestPeriod(t *testing.T) {
	now := time.Date(2026, 12, 26, 10, 0, 0, 0, time.UTC)
	later, past := now.AddDate(0, 0, 5), now.AddDate(0, 0, -5)
	if start, end := Period(now, nil, 30); !start.Equal(now) || !end.Equal(now.AddDate(0, 0, 30)) {
		t.Errorf("new subscription: %v to %v", start, end)
	}
	if start, end := Period(now, &later, 30); !start.Equal(later) || !end.Equal(now.AddDate(0, 0, 35)) {
		t.Errorf("an early renewal must keep the remaining days: %v to %v", start, end)
	}
	if start, _ := Period(now, &past, 30); !start.Equal(now) {
		t.Errorf("after a gap the new period starts now, got %v", start)
	}
}

func TestCouponUsable(t *testing.T) {
	now, one := time.Now(), 1
	yesterday := now.AddDate(0, 0, -1)
	for name, c := range map[string]struct {
		coupon Coupon
		want   bool
	}{
		"active":   {Coupon{IsActive: true}, true},
		"inactive": {Coupon{}, false},
		"expired":  {Coupon{IsActive: true, ExpiresAt: &yesterday}, false},
		"used up":  {Coupon{IsActive: true, MaxRedemptions: &one, RedeemedCount: 1}, false},
		"one left": {Coupon{IsActive: true, MaxRedemptions: &one}, true},
	} {
		if got, why := c.coupon.Usable(now); got != c.want || (!got && why == "") {
			t.Errorf("%s: usable = %v (%q)", name, got, why)
		}
	}
}
