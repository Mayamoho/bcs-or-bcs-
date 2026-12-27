// Package session signs and reads access tokens and guards routes.
package session

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Cookie names. The refresh cookie is only sent to the auth endpoints.
const (
	AccessCookie  = "bcs_access"
	RefreshCookie = "bcs_refresh"
	RefreshPath   = "/api/v1/auth"
)

// Role names, equal to the user_role type in the database.
const (
	RoleLearner = "learner"
	RoleEditor  = "editor"
	RoleAdmin   = "admin"
)

// errEnded is the reason for a token that EndAll made useless.
var errEnded = errors.New("this login has ended")

// Principal is the logged-in user of a request.
type Principal struct {
	UserID uuid.UUID
	Role   string
}

// claims is the content of the token. It holds no personal data.
type claims struct {
	Role string `json:"role"`
	Made int64  `json:"made"` // when the token was made, in milliseconds
	jwt.RegisteredClaims
}

// Manager signs and verifies tokens.
type Manager struct {
	secret []byte
	ttl    time.Duration
	ended  cache.Store // remembers for whom all logins ended, see EndAll
}

// NewManager creates a Manager.
func NewManager(secret string, ttl time.Duration, ended cache.Store) *Manager {
	return &Manager{secret: []byte(secret), ttl: ttl, ended: ended}
}

// Sign creates an access token for a user.
func (m *Manager) Sign(p Principal) (string, error) {
	now := time.Now()
	c := claims{Role: p.Role, Made: now.UnixMilli(), RegisteredClaims: jwt.RegisteredClaims{
		Subject:   p.UserID.String(),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(m.ttl)),
	}}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString(m.secret)
}

// EndAll makes all access tokens of a user useless that were made before now. An access
// token lives only a few minutes, so the cache needs to remember this no longer than that.
// If the cache loses it, the tokens still end by themselves.
func (m *Manager) EndAll(ctx context.Context, user uuid.UUID) {
	m.ended.Set(ctx, "ended:"+user.String(), []byte(strconv.FormatInt(time.Now().UnixMilli(), 10)), m.ttl)
}

// Parse checks the signature, the expiry and EndAll, then returns the user.
func (m *Manager) Parse(ctx context.Context, token string) (Principal, error) {
	var c claims
	_, err := jwt.ParseWithClaims(token, &c,
		func(*jwt.Token) (any, error) { return m.secret, nil },
		jwt.WithValidMethods([]string{"HS256"}), // refuse "none" and other algorithms
		jwt.WithExpirationRequired())
	if err != nil {
		return Principal{}, err
	}
	id, err := uuid.Parse(c.Subject)
	if err != nil {
		return Principal{}, err
	}
	if value, found := m.ended.Get(ctx, "ended:"+id.String()); found {
		if end, _ := strconv.ParseInt(string(value), 10, 64); c.Made < end {
			return Principal{}, errEnded
		}
	}
	return Principal{UserID: id, Role: c.Role}, nil
}

type ctxKey struct{} // private key for the context value

// From returns the user of the request. Call it only behind RequireLogin.
func From(ctx context.Context) Principal { p, _ := ctx.Value(ctxKey{}).(Principal); return p }

// RequireLogin rejects requests without a valid access token.
func (m *Manager) RequireLogin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(AccessCookie)
		if err != nil {
			httpx.WriteError(w, r, apperr.Unauthorized("Please log in."))
			return
		}
		p, err := m.Parse(r.Context(), cookie.Value)
		if err != nil {
			httpx.WriteError(w, r, apperr.Unauthorized("Your session has expired. Please log in again."))
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, p)))
	})
}

// RoleReader returns the current role of an active user from the database.
type RoleReader interface {
	CurrentRole(ctx context.Context, id uuid.UUID) (string, error)
}

// RequireRole allows only the given roles. It reads the role from the database,
// so a removed admin loses access at once and not when the token expires.
func RequireRole(reader RoleReader, roles ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			role, err := reader.CurrentRole(r.Context(), From(r.Context()).UserID)
			if err != nil {
				httpx.WriteError(w, r, err)
				return
			}
			if !slices.Contains(roles, role) {
				httpx.WriteError(w, r, apperr.Forbidden("You do not have permission to do this."))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RateLimit bounds the general traffic of one logged-in user.
func RateLimit(c httpx.Counter, perMinute int64) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			key := "user:" + From(r.Context()).UserID.String()
			if err := httpx.Allow(r.Context(), c, key, perMinute, time.Minute); err != nil {
				httpx.WriteError(w, r, err)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
