// Package config reads every setting from environment variables in one place.
// No other package calls os.Getenv, so this file is the full list of settings.
package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds the settings the API needs to run.
type Config struct {
	Production       bool          // true when APP_ENV=production; turns on strict checks
	Version          string        // commit that is running, shown by /readyz
	Port             string        // port the HTTP server listens on
	DatabaseURL      string        // PostgreSQL connection string
	RedisURL         string        // optional; empty means "use the in-memory cache"
	JWTSecret        string        // key that signs access tokens
	AllowedOrigins   []string      // web addresses allowed to change data
	TrustedProxyHops int           // how many proxies in front of us add to X-Forwarded-For
	AccessTTL        time.Duration // life of an access token
	RefreshTTL       time.Duration // life of a refresh token
	GeminiAPIKey     string        // optional; empty means "use the built-in coach"
	GeminiModel      string        // model name, changeable without a new build
	GeminiBaseURL    string        // address of the Gemini API; tests point it to a fake server
	MetricsToken     string        // protects /metrics
	SeedOnStart      bool          // import datasets at start (useful on hosts without a shell)
	SeedDemoPassword string        // password for the demo accounts created by the seed
}

// Load reads the environment and refuses unsafe production settings.
func Load() (Config, error) {
	cfg := Config{
		Production:       os.Getenv("APP_ENV") == "production",
		Version:          fmt.Sprintf("%.7s", text("RENDER_GIT_COMMIT", "local")), // Render sets this variable by itself
		Port:             text("PORT", "8000"),
		DatabaseURL:      os.Getenv("DATABASE_URL"),
		RedisURL:         os.Getenv("REDIS_URL"),
		JWTSecret:        os.Getenv("JWT_SECRET"),
		AllowedOrigins:   list("APP_ORIGIN", "http://localhost:3000"),
		TrustedProxyHops: number("TRUSTED_PROXY_HOPS", 1),
		AccessTTL:        15 * time.Minute,
		RefreshTTL:       14 * 24 * time.Hour,
		GeminiAPIKey:     os.Getenv("GEMINI_API_KEY"),
		GeminiModel:      text("GEMINI_MODEL", "gemini-3.5-flash-lite"),
		GeminiBaseURL:    text("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com"),
		MetricsToken:     os.Getenv("METRICS_TOKEN"),
		SeedOnStart:      os.Getenv("SEED_ON_START") == "true",
		SeedDemoPassword: os.Getenv("SEED_DEMO_PASSWORD"),
	}
	// Without a database nothing works, so stop with a clear message.
	if cfg.DatabaseURL == "" {
		return cfg, errors.New("DATABASE_URL is required")
	}
	// A short signing key could be guessed, which would let anyone log in as anyone.
	if len(cfg.JWTSecret) < 32 {
		return cfg, errors.New("JWT_SECRET must be at least 32 characters")
	}
	// Catch the placeholder from .env.example before it reaches the internet.
	if cfg.Production && strings.Contains(cfg.JWTSecret, "change-me") {
		return cfg, errors.New("JWT_SECRET still has the example value")
	}
	return cfg, nil
}

// text returns a variable, or the fallback when it is empty.
func text(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// number returns a variable as an integer, or the fallback when it is not a number.
func number(key string, fallback int) int {
	if v, err := strconv.Atoi(os.Getenv(key)); err == nil {
		return v
	}
	return fallback
}

// list splits a comma separated variable and removes trailing slashes.
func list(key, fallback string) []string {
	var out []string
	for _, item := range strings.Split(text(key, fallback), ",") {
		if item = strings.TrimRight(strings.TrimSpace(item), "/"); item != "" {
			out = append(out, item)
		}
	}
	return out
}
