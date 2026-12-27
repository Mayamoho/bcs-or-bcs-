// Command server runs the BCS or BCS API.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/joho/godotenv"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/app"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// main starts the API and writes the reason when it has to stop.
func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil))) // JSON lines are easy to search on any host
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

// run starts everything in order: settings, database, migrations, cache, modules, server.
func run() error {
	// This context ends on Ctrl+C or when the host asks the process to stop.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	_ = godotenv.Load() // reads api/.env on your own computer; hosts set real variables, which win
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer db.Close()
	if err := database.Migrate(ctx, db); err != nil {
		return err
	}
	store, err := cache.New(ctx, cfg.RedisURL)
	if err != nil {
		return err
	}
	application, err := app.New(ctx, cfg, db, store)
	if err != nil {
		return err
	}
	if cfg.SeedOnStart { // for hosts that offer no shell
		if err := application.Seed(ctx, cfg); err != nil {
			return err
		}
	}
	go application.Sweeper.Run(ctx) // ends expired exams in the background

	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           application.Handler,
		ReadHeaderTimeout: 5 * time.Second,  // slow clients cannot hold connections open
		ReadTimeout:       15 * time.Second, // time to send the whole request
		WriteTimeout:      30 * time.Second, // longer than the longest AI answer
		IdleTimeout:       time.Minute,
	}
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	slog.Info("API is ready", "port", cfg.Port, "production", cfg.Production, "ai", cfg.GeminiAPIKey != "")

	select {
	case err := <-failed: // for example when the port is already used
		return err
	case <-ctx.Done():
	}
	// Graceful shutdown: finish running requests, accept no new ones.
	slog.Info("shutting down")
	wait, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(wait); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
