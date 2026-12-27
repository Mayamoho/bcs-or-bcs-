// Package platform_test checks the shared building blocks and the architecture rules.
package platform_test

import (
	"context"
	"go/parser"
	"go/token"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// The modular monolith stays modular only if nobody takes a shortcut.
func TestModulesDoNotImportEachOther(t *testing.T) {
	const modules = "github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/"
	files := 0
	err := filepath.WalkDir("../..", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") {
			return err
		}
		path = filepath.ToSlash(path)
		tree, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.ImportsOnly)
		if err != nil {
			return err
		}
		files++
		for _, imp := range tree.Imports {
			target, isModule := strings.CutPrefix(strings.Trim(imp.Path.Value, `"`), modules)
			if _, own, inModule := strings.Cut(path, "internal/modules/"); inModule && isModule && strings.Split(own, "/")[0] != target {
				t.Errorf("%s imports module %q; use internal/contracts instead", path, target)
			}
			if strings.Contains(path, "internal/platform/") && isModule {
				t.Errorf("%s: platform code must not know the modules", path)
			}
		}
		source, err := os.ReadFile(path)
		if err == nil && strings.Contains(string(source), "os.Getenv(") && !strings.HasSuffix(path, "config/config.go") && !strings.HasSuffix(path, "_test.go") {
			t.Errorf("%s reads the environment; only the config package may do that", path)
		}
		return err
	})
	if err != nil || files < 30 {
		t.Fatalf("checked %d files, error %v", files, err)
	}
}

func TestConfigRefusesUnsafeSettings(t *testing.T) {
	set := func(env, db, secret string) error {
		t.Setenv("APP_ENV", env)
		t.Setenv("DATABASE_URL", db)
		t.Setenv("JWT_SECRET", secret)
		_, err := config.Load()
		return err
	}
	long := strings.Repeat("k", 32)
	if set("production", "postgres://x", long) != nil {
		t.Error("good settings were refused")
	}
	if set("development", "", long) == nil || set("development", "postgres://x", "short") == nil || set("production", "postgres://x", long+"change-me") == nil {
		t.Error("unsafe settings were accepted")
	}
	t.Setenv("APP_ORIGIN", " https://a.example/ , https://b.example")
	t.Setenv("JWT_SECRET", long)
	t.Setenv("RENDER_GIT_COMMIT", "0123456789abcdef")
	cfg, err := config.Load()
	if err != nil || len(cfg.AllowedOrigins) != 2 || cfg.AllowedOrigins[0] != "https://a.example" {
		t.Errorf("origins = %q, error %v", cfg.AllowedOrigins, err)
	}
	if cfg.Version != "0123456" {
		t.Errorf("version = %q", cfg.Version)
	}
}

// Memory and Redis must behave the same, because the rest of the code cannot tell them apart.
func TestCacheStores(t *testing.T) {
	ctx := context.Background()
	stores := map[string]cache.Store{"memory": cache.NewMemory(50)}
	if url := os.Getenv("TEST_REDIS_URL"); url != "" {
		store, err := cache.New(ctx, url)
		if err != nil {
			t.Fatal(err)
		}
		stores["redis"] = store
	} else if os.Getenv("CI") != "" {
		t.Error("TEST_REDIS_URL is missing, so Redis was not tested")
	}
	for name, store := range stores {
		t.Run(name, func(t *testing.T) {
			key := uuid.NewString() // a new key for each run, because Redis remembers old ones
			store.Set(ctx, key, []byte("v"), 50*time.Millisecond)
			if v, ok := store.Get(ctx, key); !ok || string(v) != "v" {
				t.Error("value was not stored")
			}
			time.Sleep(80 * time.Millisecond)
			if _, ok := store.Get(ctx, key); ok {
				t.Error("value must expire")
			}
			for i := int64(1); i <= 3; i++ {
				if n, err := store.Incr(ctx, key, time.Minute); n != i || err != nil {
					t.Errorf("counter = %d, want %d, error %v", n, i, err)
				}
			}
			store.Delete(ctx, key)
			if n, _ := store.Incr(ctx, key, 50*time.Millisecond); n != 1 {
				t.Errorf("counter after delete = %d, want 1", n)
			}
			time.Sleep(80 * time.Millisecond)
			if n, _ := store.Incr(ctx, key, time.Minute); n != 1 {
				t.Errorf("counter in a new window = %d, want 1", n)
			}
		})
	}
}

// Memory is limited on small servers, so old entries must make room.
func TestMemoryStaysSmall(t *testing.T) {
	ctx, m := context.Background(), cache.NewMemory(50)
	keys := make([]string, 500) // far more than the limit
	for i := range keys {
		keys[i] = uuid.NewString()
		m.Set(ctx, keys[i], []byte("v"), time.Minute)
	}
	kept := 0
	for _, k := range keys {
		if _, ok := m.Get(ctx, k); ok {
			kept++
		}
	}
	if kept == 0 || kept > 50 {
		t.Errorf("%d entries kept, want 1 to 50", kept)
	}
}

// Many requests that miss the cache together must cause one database query.
func TestRememberLoadsOnce(t *testing.T) {
	var loads atomic.Int32
	m, wait := cache.NewMemory(10), sync.WaitGroup{}
	for range 50 {
		wait.Go(func() {
			v, err := cache.Remember(context.Background(), m, "slow", time.Minute, func(context.Context) (int, error) {
				loads.Add(1)
				time.Sleep(50 * time.Millisecond)
				return 7, nil
			})
			if v != 7 || err != nil {
				t.Errorf("got %d, %v", v, err)
			}
		})
	}
	wait.Wait()
	if loads.Load() != 1 {
		t.Errorf("loaded %d times", loads.Load())
	}
}

func TestSessionTokens(t *testing.T) {
	m := session.NewManager(strings.Repeat("a", 32), time.Minute, cache.NewMemory(10))
	p := session.Principal{UserID: uuid.New(), Role: session.RoleLearner}
	token, err := m.Sign(p)
	if err != nil {
		t.Fatal(err)
	}
	if got, err := m.Parse(t.Context(), token); err != nil || got != p {
		t.Errorf("got %+v, %v", got, err)
	}
	other := session.NewManager(strings.Repeat("b", 32), time.Minute, cache.NewMemory(10))
	expired, _ := session.NewManager(strings.Repeat("a", 32), -time.Minute, cache.NewMemory(10)).Sign(p)
	// "alg": "none" with an empty signature is a classic attack on JWT libraries.
	none := "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0." + strings.Split(token, ".")[1] + "."
	if _, err := other.Parse(t.Context(), token); err == nil {
		t.Error("a token signed with another key was accepted")
	}
	for name, bad := range map[string]string{"expired": expired, "unsigned": none, "changed": token[:len(token)-3] + "abc", "empty": ""} {
		if _, err := m.Parse(t.Context(), bad); err == nil {
			t.Errorf("%s token was accepted", name)
		}
	}
}

func TestEndAllStopsOldTokensOnly(t *testing.T) {
	m := session.NewManager(strings.Repeat("a", 32), time.Minute, cache.NewMemory(10))
	p, neighbour := session.Principal{UserID: uuid.New(), Role: session.RoleLearner}, session.Principal{UserID: uuid.New(), Role: session.RoleLearner}
	old, _ := m.Sign(p)
	untouched, _ := m.Sign(neighbour)
	time.Sleep(2 * time.Millisecond) // tokens count time in milliseconds
	m.EndAll(t.Context(), p.UserID)
	fresh, _ := m.Sign(p)
	if _, err := m.Parse(t.Context(), old); err == nil {
		t.Error("a token from before EndAll was accepted")
	}
	for name, token := range map[string]string{"new": fresh, "other user's": untouched} {
		if _, err := m.Parse(t.Context(), token); err != nil {
			t.Errorf("the %s token was refused: %v", name, err)
		}
	}
}

func TestOriginAndClientAddress(t *testing.T) {
	var ip string
	h := httpx.Observe(1)(httpx.CheckOrigin([]string{"https://good.example"})(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) { ip = httpx.ClientIP(r.Context()) })))
	call := func(method, origin, forwarded string) int {
		r := httptest.NewRequest(method, "/", nil)
		r.Header.Set("Origin", origin)
		r.Header.Set("X-Forwarded-For", forwarded)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	if call("POST", "https://evil.example", "") != http.StatusForbidden || call("POST", "https://good.example", "") != http.StatusOK || call("GET", "https://evil.example", "") != http.StatusOK {
		t.Error("the origin check is wrong")
	}
	call("GET", "", "1.1.1.1, 9.9.9.9") // the first entry was typed by the caller
	if ip != "9.9.9.9" {
		t.Errorf("client address = %s; only the trusted proxy's entry counts", ip)
	}
}
