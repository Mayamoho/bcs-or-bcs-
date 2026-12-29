package app

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"maps"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// All integration tests share one server and one fresh database.
var (
	srv      *httptest.Server
	db       *pgxpool.Pool
	theApp   *App
	aiCalls  atomic.Int32           // requests that reached the fake Gemini
	aiAnswer atomic.Pointer[string] // what the fake Gemini says; nil = server error
	aiBody   atomic.Pointer[string] // the last request the fake Gemini received
)

const demoPassword = "Integration123"

func TestMain(m *testing.M) {
	base := os.Getenv("TEST_DATABASE_URL")
	if base == "" {
		if os.Getenv("CI") != "" {
			fmt.Println("TEST_DATABASE_URL is required in CI")
			os.Exit(1)
		}
		fmt.Println("integration tests skipped: start `go run ./cmd/devdb` and set TEST_DATABASE_URL")
		os.Exit(0)
	}
	os.Exit(runTests(m, base))
}

// runTests creates a database, starts the server, runs the tests and cleans up.
func runTests(m *testing.M, base string) int {
	ctx := context.Background()
	must := func(err error) {
		if err != nil {
			panic(err)
		}
	}
	root, err := pgx.Connect(ctx, base)
	must(err)
	defer root.Close(ctx)
	name := fmt.Sprintf("test_%d", time.Now().UnixNano())
	_, err = root.Exec(ctx, "CREATE DATABASE "+name)
	must(err)
	defer func() { _, _ = root.Exec(ctx, "DROP DATABASE "+name+" WITH (FORCE)") }()

	u, err := url.Parse(base)
	must(err)
	u.Path = "/" + name
	db, err = database.Connect(ctx, u.String())
	must(err)
	defer db.Close()
	must(database.Migrate(ctx, db))

	gemini := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		aiCalls.Add(1)
		b, _ := io.ReadAll(r.Body)
		body := string(b)
		aiBody.Store(&body)
		text := aiAnswer.Load()
		if text == nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"status": "completed", "steps": []any{
			map[string]any{"type": "model_output", "content": []any{map[string]any{"type": "text", "text": *text}}}}})
	}))
	defer gemini.Close()

	cfg := testConfig()
	cfg.GeminiBaseURL = gemini.URL
	testStore = cache.NewMemory(5000)
	theApp, err = New(ctx, cfg, db, testStore)
	must(err)
	must(theApp.Seed(ctx, cfg))
	background, stop := context.WithCancel(ctx)
	defer stop()
	go theApp.Sweeper.Run(background)
	srv = httptest.NewServer(theApp.Handler)
	defer srv.Close()
	return m.Run()
}

// testConfig returns settings for tests.
func testConfig() config.Config {
	return config.Config{Version: "abc1234", JWTSecret: strings.Repeat("test-key", 5), AllowedOrigins: []string{"http://web.test"}, TrustedProxyHops: 1,
		AccessTTL: 15 * time.Minute, RefreshTTL: time.Hour, SeedDemoPassword: demoPassword, GeminiAPIKey: "k", GeminiModel: "m"}
}

// client is one browser with its own cookies and its own address.
type client struct {
	t  *testing.T
	c  *http.Client
	ip string
	id string // user ID after registration
}

var clientNumber atomic.Int32

func newClient(t *testing.T) *client {
	jar, _ := cookiejar.New(nil)
	n := clientNumber.Add(1)
	return &client{t: t, c: &http.Client{Jar: jar}, ip: fmt.Sprintf("10.0.%d.%d", n/250, n%250)}
}

// raw sends a request and returns the status and the body as text.
func (c *client) raw(method, path string, body any) (int, string) {
	c.t.Helper()
	var reader io.Reader
	switch b := body.(type) {
	case nil:
	case string:
		reader = strings.NewReader(b)
	default:
		data, err := json.Marshal(b)
		if err != nil {
			c.t.Fatal(err)
		}
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequest(method, srv.URL+"/api/v1"+path, reader)
	if err != nil {
		c.t.Fatal(err)
	}
	req.Header.Set("X-Forwarded-For", c.ip)
	res, err := c.c.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	text, err := io.ReadAll(res.Body)
	if err != nil {
		c.t.Fatal(err)
	}
	// Vercel stores proxied answers unless they forbid it. Another learner must never get them.
	if got := res.Header.Get("Cache-Control"); got != "no-store" {
		c.t.Errorf("%s %s: Cache-Control is %q, want no-store", method, path, got)
	}
	return res.StatusCode, string(text)
}

// m is a decoded JSON object.
type m = map[string]any

// want sends a request, checks the status and returns the JSON object.
func (c *client) want(status int, method, path string, body any) m {
	c.t.Helper()
	got, text := c.raw(method, path, body)
	if got != status {
		c.t.Fatalf("%s %s: status %d, want %d: %.400s", method, path, got, status, text)
	}
	var out m
	if strings.HasPrefix(text, "[") { // wrap lists, so every answer is an object
		text = `{"items":` + text + `}`
	}
	if err := json.Unmarshal([]byte(text), &out); err != nil {
		c.t.Fatalf("%s %s: not JSON: %.200s", method, path, text)
	}
	return out
}

// code sends a request that must fail and returns the error code.
func (c *client) code(status int, method, path string, body any) string {
	c.t.Helper()
	return c.want(status, method, path, body)["error"].(m)["code"].(string)
}

// learner registers a new Free account.
func learner(t *testing.T) *client {
	t.Helper()
	c := newClient(t)
	email := fmt.Sprintf("user%d@example.com", clientNumber.Add(1))
	c.id = c.want(201, "POST", "/auth/register", m{"name": "Test Learner", "email": email, "password": "Secret123"})["id"].(string)
	return c
}

// proLearner registers an account with an active subscription.
func proLearner(t *testing.T) *client {
	t.Helper()
	c := learner(t)
	staff(t, "admin").want(200, "POST", "/admin/users/"+c.id+"/grant", m{"days": 30})
	return c
}

// staff logs in the seeded demo account of a role.
func staff(t *testing.T, name string) *client {
	t.Helper()
	c := newClient(t)
	resetLimits()
	c.id = c.want(200, "POST", "/auth/login", m{"email": name + "@bcs.test", "password": demoPassword})["id"].(string)
	return c
}

// sql runs a statement, for example to move an exam into the past.
func sql(t *testing.T, query string, args ...any) {
	t.Helper()
	if _, err := db.Exec(context.Background(), query, args...); err != nil {
		t.Fatal(err)
	}
}

// number reads one number from the database.
func number(t *testing.T, query string, args ...any) (n int) {
	t.Helper()
	if err := db.QueryRow(context.Background(), query, args...).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// itoa writes a number for an address.
func itoa(n int) string { return strconv.Itoa(n) }

// merge puts two objects together.
func merge(a, b m) m {
	out := maps.Clone(a)
	maps.Copy(out, b)
	return out
}

// toJSON writes an answer as text, to look for words that must not be in it.
func toJSON(v any) string {
	text, _ := json.Marshal(v)
	return string(text)
}

// start begins an exam and returns its ID.
func (c *client) start(mode string) string {
	c.t.Helper()
	return c.want(201, "POST", "/attempts", m{"mode": mode})["id"].(string)
}

// answer fills positions with correct ('c') or wrong ('w') options; '-' leaves one empty.
func (c *client) answer(id, pattern string) []m {
	c.t.Helper()
	rows, err := db.Query(context.Background(), `SELECT position, correct_option FROM attempt_questions WHERE attempt_id = $1 ORDER BY position`, id)
	if err != nil {
		c.t.Fatal(err)
	}
	defer rows.Close()
	var changes []m
	for rows.Next() {
		var position int
		var correct string
		if err := rows.Scan(&position, &correct); err != nil {
			c.t.Fatal(err)
		}
		if position > len(pattern) || pattern[position-1] == '-' {
			continue
		}
		choice := correct
		if pattern[position-1] == 'w' {
			choice = string("ABCD"[(correct[0]-'A'+1)%4])
		}
		changes = append(changes, m{"position": position, "selected_option": choice, "is_marked": false, "is_guess": false, "client_seq": time.Now().UnixMilli()})
	}
	return changes
}

// take runs a whole exam and returns its result.
func (c *client) take(mode, pattern string) m {
	c.t.Helper()
	id := c.start(mode)
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": c.answer(id, pattern)})
	return c.want(200, "GET", "/attempts/"+id+"/result", nil)
}
