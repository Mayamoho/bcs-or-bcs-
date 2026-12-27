// Package cache stores small values that are read often and change rarely.
// It has two versions with the same behaviour: Redis for many API copies, and
// memory for a single copy. The rest of the code cannot tell them apart.
package cache

import (
	"context"
	"encoding/json"
	"log/slog"
	"math/rand/v2"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
	"golang.org/x/sync/singleflight"
)

// Store is what the application needs from a cache.
type Store interface {
	Get(ctx context.Context, key string) ([]byte, bool)
	Set(ctx context.Context, key string, value []byte, ttl time.Duration)
	Delete(ctx context.Context, keys ...string)
	Incr(ctx context.Context, key string, window time.Duration) (int64, error)
}

// New connects to Redis when an address is given, otherwise it uses memory.
func New(ctx context.Context, redisURL string) (Store, error) {
	if redisURL == "" {
		slog.Info("cache: using memory (single copy only)")
		return NewMemory(5000), nil
	}
	opt, err := redis.ParseURL(redisURL)
	if err != nil {
		return nil, err
	}
	client := redis.NewClient(opt)
	if err := client.Ping(ctx).Err(); err != nil {
		return nil, err
	}
	slog.Info("cache: using redis")
	return &redisStore{client}, nil
}

// ---------------------------------------------------------------- memory store

type entry struct {
	value   []byte
	count   int64
	expires time.Time
}

// Memory is a map with expiry times and a size limit.
type Memory struct {
	mu    sync.Mutex
	items map[string]entry
	limit int
}

// NewMemory creates a memory store that keeps at most limit entries.
func NewMemory(limit int) *Memory { return &Memory{items: map[string]entry{}, limit: limit} }

// Get returns a value that has not expired.
func (m *Memory) Get(_ context.Context, key string) ([]byte, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.items[key]
	if !ok || time.Now().After(e.expires) {
		return nil, false
	}
	return e.value, true
}

// Set stores a value and makes room first when the store is full.
func (m *Memory) Set(_ context.Context, key string, value []byte, ttl time.Duration) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.makeRoom()
	m.items[key] = entry{value: value, expires: time.Now().Add(ttl)}
}

// Delete removes keys.
func (m *Memory) Delete(_ context.Context, keys ...string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, k := range keys {
		delete(m.items, k)
	}
}

// Incr adds one to a counter that starts again after the window.
func (m *Memory) Incr(_ context.Context, key string, window time.Duration) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.items[key]
	if !ok || time.Now().After(e.expires) {
		m.makeRoom()
		e = entry{expires: time.Now().Add(window)} // a new window begins
	}
	e.count++
	m.items[key] = e
	return e.count, nil
}

// makeRoom drops expired entries first, then a few others if that is not enough.
// The caller already holds the lock.
func (m *Memory) makeRoom() {
	if len(m.items) < m.limit {
		return
	}
	now := time.Now()
	for k, e := range m.items {
		if now.After(e.expires) {
			delete(m.items, k)
		}
	}
	for k := range m.items { // Go walks maps in random order, so this evicts at random
		if len(m.items) < m.limit*9/10 {
			return
		}
		delete(m.items, k)
	}
}

// ----------------------------------------------------------------- redis store

type redisStore struct{ c *redis.Client }

// Get treats any Redis problem as a miss, so the database answers instead.
func (s *redisStore) Get(ctx context.Context, key string) ([]byte, bool) {
	b, err := s.c.Get(ctx, key).Bytes()
	return b, err == nil
}

// Set ignores errors on purpose: a failed write only means a later miss.
func (s *redisStore) Set(ctx context.Context, key string, value []byte, ttl time.Duration) {
	if err := s.c.Set(ctx, key, value, ttl).Err(); err != nil {
		slog.Warn("cache set failed", "key", key, "error", err)
	}
}

// Delete removes keys for every API copy at once.
func (s *redisStore) Delete(ctx context.Context, keys ...string) {
	if err := s.c.Del(ctx, keys...).Err(); err != nil {
		slog.Warn("cache delete failed", "keys", keys, "error", err)
	}
}

// Incr counts and sets the expiry on the first use, in one atomic step.
var incrScript = redis.NewScript(`local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n`)

// Incr adds one to a counter in Redis. The counter starts again after the window.
func (s *redisStore) Incr(ctx context.Context, key string, window time.Duration) (int64, error) {
	return incrScript.Run(ctx, s.c, []string{key}, window.Milliseconds()).Int64()
}

// ----------------------------------------------------------------- cache-aside

var group singleflight.Group // makes parallel loads of one key share a single query

// Remember is the cache-aside pattern in one call: return the cached value, or
// run load, store the result and return it.
func Remember[T any](ctx context.Context, s Store, key string, ttl time.Duration, load func(context.Context) (T, error)) (T, error) {
	var value T
	if raw, ok := s.Get(ctx, key); ok && json.Unmarshal(raw, &value) == nil {
		return value, nil // hit
	}
	// Miss. Only one goroutine loads; the others wait for its answer.
	result, err, _ := group.Do(key, func() (any, error) {
		// If the first caller leaves early, the others must still get their answer.
		loaded, err := load(context.WithoutCancel(ctx))
		if err != nil {
			return loaded, err
		}
		if raw, err := json.Marshal(loaded); err == nil {
			jitter := time.Duration(rand.Int64N(int64(ttl)/10 + 1)) // spread expiry times
			s.Set(ctx, key, raw, ttl-jitter)
		}
		return loaded, nil
	})
	if err != nil {
		return value, err
	}
	return result.(T), nil
}
