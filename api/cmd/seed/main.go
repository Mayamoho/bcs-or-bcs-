// Command seed creates the tables, imports the question files and adds the demo
// accounts. It can be run as often as you like.
package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/joho/godotenv"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/app"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// main fills the database once and stops.
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "seed failed:", err)
		os.Exit(1)
	}
	fmt.Println("Seed finished.")
}

// run does the work. A function that returns an error is easier to read than many exits.
func run() error {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	defer cancel()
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
	// Use the shared cache when there is one, so a running API sees new questions at once.
	store, err := cache.New(ctx, cfg.RedisURL)
	if err != nil {
		return err
	}
	application, err := app.New(ctx, cfg, db, store)
	if err != nil {
		return err
	}
	return application.Seed(ctx, cfg)
}
