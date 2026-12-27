package httpx

import (
	"context"
	"log/slog"
	"net"
	"net/http"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
)

// ctxKey is private, so no other package can overwrite our context values.
type ctxKey int

const (
	requestIDKey ctxKey = iota
	clientIPKey
)

// Metrics read by Prometheus from /metrics.
var requestSeconds = promauto.NewHistogramVec(prometheus.HistogramOpts{
	Name:    "http_request_seconds",
	Help:    "Time spent per request.",
	Buckets: []float64{.005, .01, .025, .05, .1, .3, .8, 1.5, 5, 12},
}, []string{"method", "route", "status"})

// RequestID returns the ID that links a user's error to our logs.
func RequestID(ctx context.Context) string { id, _ := ctx.Value(requestIDKey).(string); return id }

// ClientIP returns the caller's address found by the Observe middleware.
func ClientIP(ctx context.Context) string { ip, _ := ctx.Value(clientIPKey).(string); return ip }

// statusWriter remembers the status code so it can be logged afterwards.
type statusWriter struct {
	http.ResponseWriter
	status int
}

// WriteHeader stores the code, then passes it on.
func (w *statusWriter) WriteHeader(code int) { w.status = code; w.ResponseWriter.WriteHeader(code) }

// Observe adds a request ID and the client address, recovers from panics, and
// writes one log line and one metric per request.
func Observe(proxyHops int) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			id := uuid.NewString()
			w.Header().Set("X-Request-ID", id)
			ctx := context.WithValue(r.Context(), requestIDKey, id)
			ctx = context.WithValue(ctx, clientIPKey, clientIP(r, proxyHops))
			r = r.WithContext(ctx)
			sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}

			defer func() {
				// A bug in one request must not stop the whole server.
				if p := recover(); p != nil {
					slog.Error("panic", "request_id", id, "panic", p, "stack", string(debug.Stack()))
					WriteError(sw, r, apperr.New(http.StatusInternalServerError, "INTERNAL", "Something went wrong on our side. Please try again."))
				}
				// Use the route pattern, not the path, so IDs do not create endless metrics.
				route := chi.RouteContext(r.Context()).RoutePattern()
				if route == "" {
					route = "unmatched"
				}
				took := time.Since(start)
				requestSeconds.WithLabelValues(r.Method, route, strconv.Itoa(sw.status)).Observe(took.Seconds())
				if route != "/healthz" { // health checks would fill the log
					slog.Info("request", "request_id", id, "method", r.Method, "route", route, "status", sw.status, "ms", took.Milliseconds(),
						"proxies", len(forwarded(r))) // shows which TRUSTED_PROXY_HOPS is right on this host
				}
			}()
			next.ServeHTTP(sw, r)
		})
	}
}

// forwarded lists the addresses that proxies added, oldest first. A proxy may add
// to the header line or send a second line, so all lines are joined.
func forwarded(r *http.Request) []string {
	var out []string
	for _, part := range strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",") {
		if part = strings.TrimSpace(part); part != "" {
			out = append(out, part)
		}
	}
	return out
}

// clientIP reads the address added by the last trusted proxy. Entries further to
// the left were sent by the caller and can be faked, so they are ignored.
func clientIP(r *http.Request, hops int) string {
	if parts := forwarded(r); hops > 0 && len(parts) > 0 {
		return parts[max(len(parts)-hops, 0)]
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// SecureHeaders adds headers that switch off risky browser behaviour.
func SecureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")                                     // do not guess file types
		h.Set("X-Frame-Options", "DENY")                                               // no embedding in other sites
		h.Set("Referrer-Policy", "no-referrer")                                        // do not leak addresses
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'") // the API serves data only
		next.ServeHTTP(w, r)
	})
}

// CheckOrigin blocks requests that change data when they come from another site.
// Browsers always send Origin on such requests. Tools like curl do not, and they
// carry no victim's cookies, so a missing header is allowed.
func CheckOrigin(allowed []string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			safe := r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions
			origin := r.Header.Get("Origin")
			if !safe && origin != "" && !slices.Contains(allowed, origin) {
				WriteError(w, r, apperr.Forbidden("This request came from an unknown website."))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// Counter is the part of the cache that rate limiting needs.
type Counter interface {
	Incr(ctx context.Context, key string, window time.Duration) (int64, error)
	Delete(ctx context.Context, keys ...string)
}

// Allow counts one use of key and reports an error when the limit is passed.
func Allow(ctx context.Context, c Counter, key string, limit int64, window time.Duration) error {
	n, err := c.Incr(ctx, "rl:"+key, window)
	if err != nil {
		slog.Warn("rate limiter unavailable", "error", err)
		return nil // a broken counter must not lock everyone out
	}
	if n > limit {
		return apperr.New(http.StatusTooManyRequests, "RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.")
	}
	return nil
}

// Forget sets a limit back to zero, for example after a correct password.
func Forget(ctx context.Context, c Counter, key string) { c.Delete(ctx, "rl:"+key) }
