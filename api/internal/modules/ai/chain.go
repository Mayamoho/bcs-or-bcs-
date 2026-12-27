package ai

import (
	"context"
	"log/slog"
	"sync"
	"time"
)

// Chain asks the external provider first and the built-in coach when that fails
// (the Chain of Responsibility pattern). A circuit breaker stops asking a provider
// that keeps failing, so learners do not wait for a service that is down.
type Chain struct {
	external Provider // nil when no key is set
	coach    Provider

	mu        sync.Mutex
	failures  int       // failures in a row
	openUntil time.Time // the external provider is skipped until then
}

const (
	maxFailures = 3
	coolDown    = time.Minute
)

// NewChain creates the chain. external may be nil.
func NewChain(external Provider) *Chain { return &Chain{external: external, coach: Coach{}} }

// External says whether an external provider should be asked now.
func (c *Chain) External() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.external != nil && time.Now().After(c.openUntil)
}

// record counts failures and opens or closes the circuit.
func (c *Chain) record(err error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if err == nil {
		c.failures = 0
		return
	}
	c.failures++
	slog.Warn("AI provider failed, the built-in coach answers", "provider", c.external.Name(), "failures", c.failures, "error", err)
	if c.failures >= maxFailures {
		c.openUntil, c.failures = time.Now().Add(coolDown), 0
	}
}

// run tries the external provider when allowed is true, then the coach. It returns
// the answer and the name of who gave it.
func run[T any](ctx context.Context, c *Chain, allowed bool, call func(Provider) (T, error)) (T, string, error) {
	if allowed && c.External() {
		out, err := call(c.external)
		if ctx.Err() == nil { // a learner who left is not the provider's fault
			c.record(err)
		}
		if err == nil {
			return out, c.external.Name(), nil
		}
	}
	out, err := call(c.coach)
	return out, c.coach.Name(), err
}
