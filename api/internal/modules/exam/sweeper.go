package exam

import (
	"context"
	"log/slog"
	"time"
)

// Sweeper ends exams whose time is over even when the learner closed the page.
// It sleeps until the next known end time instead of asking the database every few
// seconds. That lets a free serverless database sleep when nobody takes an exam.
type Sweeper struct {
	svc  *Service
	wake chan time.Duration // time until a new exam ends
}

// newSweeper creates the helper that ends exams whose time is over.
func newSweeper(s *Service) *Sweeper { return &Sweeper{svc: s, wake: make(chan time.Duration, 64)} }

// Notify tells the sweeper that an exam ends after d. It never blocks.
func (w *Sweeper) Notify(d time.Duration) {
	select {
	case w.wake <- d:
	default: // the queue is full; the next sweep reads the end times from the database anyway
	}
}

// Run works until ctx ends. Every API copy runs one sweeper: row locks make sure
// that an exam is still marked only once.
func (w *Sweeper) Run(ctx context.Context) {
	timer := time.NewTimer(0) // sweep once at start, for exams that ended while the API was down
	defer timer.Stop()
	due := time.Now()
	for {
		select {
		case <-ctx.Done():
			return
		case d := <-w.wake:
			at := time.Now().Add(d + grace + time.Second)
			if due.IsZero() || at.Before(due) { // this exam ends before the one we wait for
				due = at
				timer.Reset(d + grace + time.Second)
			}
		case <-timer.C:
			next, ok := w.sweep(ctx)
			due = time.Time{} // nothing to wait for
			if ok {
				due = time.Now().Add(next)
				timer.Reset(next)
			}
		}
	}
}

// sweep closes everything that is due and returns when to look again.
func (w *Sweeper) sweep(ctx context.Context) (time.Duration, bool) {
	const retry = time.Minute // wait this long after a database problem
	ids, err := dueAttempts(ctx, w.svc.db, grace)
	if err != nil {
		slog.Error("sweep failed", "error", err)
		return retry, ctx.Err() == nil
	}
	for _, id := range ids {
		if err := w.svc.CloseExpired(ctx, id); err != nil {
			slog.Error("could not close exam", "attempt", id, "error", err)
			return retry, true
		}
	}
	if len(ids) > 0 {
		slog.Info("closed expired exams", "count", len(ids))
	}
	seconds, err := nextExpiry(ctx, w.svc.db)
	if err != nil {
		return retry, ctx.Err() == nil
	}
	if seconds == nil {
		return 0, false // no exam runs, so sleep until Notify
	}
	return max(time.Duration(*seconds*float64(time.Second))+grace+time.Second, time.Second), true
}
