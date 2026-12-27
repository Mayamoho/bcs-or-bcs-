// Package database opens PostgreSQL, applies migrations and runs transactions.
package database

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"

	"github.com/Mayamoho/bcs-or-bcs-/api/migrations"
)

// Querier is satisfied by both a pool and a transaction, so a repository
// function works in either.
type Querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// Connect opens a connection pool and checks that the database answers.
func Connect(ctx context.Context, url string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("read DATABASE_URL: %w", err)
	}
	cfg.MaxConns = 10                                // small, because free databases allow few connections
	cfg.MinConns = 0                                 // let a serverless database go to sleep
	cfg.MaxConnIdleTime = 2 * time.Minute            // drop unused connections soon
	cfg.HealthCheckPeriod = 30 * time.Second         // check idle connections (no query is sent)
	cfg.ConnConfig.ConnectTimeout = 15 * time.Second // a sleeping database needs time to wake
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("connect to database: %w", err)
	}
	return pool, nil
}

// Migrate applies new migrations. A database lock makes sure that two API copies
// starting together do not run them at the same time.
func Migrate(ctx context.Context, pool *pgxpool.Pool) error {
	db := stdlib.OpenDBFromPool(pool) // goose needs the standard database/sql type
	defer db.Close()
	locker, err := lock.NewPostgresSessionLocker()
	if err != nil {
		return err
	}
	provider, err := goose.NewProvider(goose.DialectPostgres, db, migrations.FS, goose.WithSessionLocker(locker))
	if err != nil {
		return err
	}
	_, err = provider.Up(ctx)
	return err
}

// WithTx runs fn in a transaction: commit on success, roll back on any error.
func WithTx(ctx context.Context, pool *pgxpool.Pool, fn func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, pool, fn)
}

// IsUnique reports whether err is a unique constraint violation.
func IsUnique(err error) bool { return hasCode(err, "23505") }

// IsForeignKey reports whether err is a foreign key violation (row still in use).
func IsForeignKey(err error) bool { return hasCode(err, "23503") || hasCode(err, "23001") }

// hasCode compares the PostgreSQL error code.
func hasCode(err error, code string) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == code
}

// IsNoRows reports whether a query found nothing.
func IsNoRows(err error) bool { return errors.Is(err, pgx.ErrNoRows) }
