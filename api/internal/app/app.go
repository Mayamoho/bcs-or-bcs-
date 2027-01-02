// Package app connects the modules and defines every route. It is the only place
// that knows all modules (the composition root).
package app

import (
	"context"
	"crypto/subtle"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/admin"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/ai"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/billing"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/catalog"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/challenge"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/exam"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/identity"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/insight"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/quick"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/vault"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// App is the finished application.
type App struct {
	Handler http.Handler
	Sweeper *exam.Sweeper // must run in the background

	db      *pgxpool.Pool
	catalog *catalog.Service
	billing *billing.Service
	exam    *exam.Service
}

// New builds all modules in the order of their needs.
func New(ctx context.Context, cfg config.Config, db *pgxpool.Pool, store cache.Store) (*App, error) {
	tokens := session.NewManager(cfg.JWTSecret, cfg.AccessTTL, store)

	// Services. Each one receives small interfaces, never another module.
	adminSvc := admin.NewService(db, store)
	identitySvc, err := identity.NewService(ctx, db, tokens, store, adminSvc, cfg.RefreshTTL)
	if err != nil {
		return nil, err
	}
	billingSvc := billing.NewService(db, store, billing.SimulatedGateway{}, adminSvc)
	catalogSvc := catalog.NewService(db, store, adminSvc)
	vaultSvc := vault.NewService(db, catalogSvc, adminSvc)
	examSvc := exam.NewService(db, store, catalogSvc, billingSvc, vaultSvc, adminSvc, vaultSvc)
	quickSvc := quick.NewService(db, catalogSvc, billingSvc, vaultSvc, examSvc, adminSvc, adminSvc)
	challengeSvc := challenge.NewService(db, catalogSvc, examSvc)
	insightSvc := insight.NewService(db, catalogSvc, billingSvc, examSvc, store)
	var external ai.Provider // stays nil without a key, and the built-in coach answers
	if cfg.GeminiAPIKey != "" {
		external = ai.NewGemini(cfg.GeminiBaseURL, cfg.GeminiAPIKey, cfg.GeminiModel)
	}
	aiSvc := ai.NewService(db, ai.NewChain(external), insightSvc, identitySvc, catalogSvc, billingSvc, adminSvc, adminSvc)

	// Handlers.
	identityH := identity.NewHandler(identitySvc, cfg.Production, cfg.AccessTTL, cfg.RefreshTTL)
	billingH, catalogH, examH := billing.NewHandler(billingSvc), catalog.NewHandler(catalogSvc), exam.NewHandler(examSvc)
	vaultH, insightH, aiH, adminH := vault.NewHandler(vaultSvc), insight.NewHandler(insightSvc), ai.NewHandler(aiSvc), admin.NewHandler(adminSvc)
	quickH, challengeH := quick.NewHandler(quickSvc), challenge.NewHandler(challengeSvc)

	r := chi.NewRouter()
	r.Use(httpx.Observe(cfg.TrustedProxyHops), httpx.SecureHeaders)
	r.Use(middleware.Compress(5, "application/json")) // a 100-question paper becomes about four times smaller
	r.Use(middleware.Timeout(25 * time.Second))       // no request may hold a database connection forever
	r.NotFound(httpx.Handle(func(http.ResponseWriter, *http.Request) error { return apperr.NotFound("This address") }))
	r.MethodNotAllowed(httpx.Handle(func(http.ResponseWriter, *http.Request) error {
		return apperr.New(http.StatusMethodNotAllowed, "BAD_REQUEST", "This address does not support that method.")
	}))

	// Operations. /healthz must not use the database, or pings would keep it awake.
	// HTTP monitors often check with HEAD. net/http omits the body for those requests.
	health := func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		_, _ = w.Write([]byte("ok"))
	}
	r.Get("/healthz", health)
	r.Head("/healthz", health)
	ready := httpx.Handle(func(w http.ResponseWriter, r *http.Request) error {
		w.Header().Set("Cache-Control", "no-store")
		if err := db.Ping(r.Context()); err != nil {
			return apperr.New(http.StatusServiceUnavailable, "NOT_READY", "The database is not reachable.")
		}
		return httpx.JSON(w, http.StatusOK, map[string]any{"ready": true, "version": cfg.Version})
	})
	r.Get("/readyz", ready)
	r.Head("/readyz", ready)
	r.Handle("/metrics", metrics(cfg))

	r.Route("/api/v1", func(r chi.Router) {
		r.Use(httpx.CheckOrigin(cfg.AllowedOrigins))

		// Visitors.
		identityH.Public(r)
		billingH.Public(r)
		examH.Public(r)
		quickH.Public(r)
		challengeH.Public(r)

		// Logged-in users.
		r.Group(func(r chi.Router) {
			r.Use(tokens.RequireLogin, session.RateLimit(store, 240))
			identityH.Private(r)
			billingH.Private(r)
			catalogH.Private(r)
			examH.Private(r)
			vaultH.Private(r)
			quickH.Private(r)
			challengeH.Private(r)
			insightH.Private(r)
			aiH.Private(r)
		})

		// Staff.
		r.Route("/admin", func(r chi.Router) {
			r.Use(tokens.RequireLogin, session.RateLimit(store, 240))
			r.Group(func(r chi.Router) { // editors manage content
				r.Use(session.RequireRole(identitySvc, session.RoleEditor, session.RoleAdmin))
				catalogH.Editor(r)
			})
			r.Group(func(r chi.Router) { // admins manage everything else
				r.Use(session.RequireRole(identitySvc, session.RoleAdmin))
				adminH.Admin(r)
				identityH.Admin(r)
				billingH.Admin(r)
				examH.Admin(r)
				insightH.Admin(r)
			})
		})
	})
	return &App{Handler: r, Sweeper: examSvc.Sweeper(), db: db, catalog: catalogSvc, billing: billingSvc, exam: examSvc}, nil
}

// metrics protects the numbers with a token. Without a token the page exists only
// in development.
func metrics(cfg config.Config) http.Handler {
	next := promhttp.Handler()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		open := cfg.MetricsToken == "" && !cfg.Production
		given := []byte(r.Header.Get("Authorization"))
		valid := cfg.MetricsToken != "" && subtle.ConstantTimeCompare(given, []byte("Bearer "+cfg.MetricsToken)) == 1
		if !open && !valid {
			httpx.WriteError(w, r, apperr.NotFound("This address"))
			return
		}
		next.ServeHTTP(w, r)
	})
}
