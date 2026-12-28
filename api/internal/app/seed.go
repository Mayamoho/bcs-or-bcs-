package app

import (
	"bytes"
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"time"

	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/billing"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/exam"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/modules/identity"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/config"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
	"github.com/Mayamoho/bcs-or-bcs-/api/seed"
)

// Seed imports the question files and creates the demo accounts. Running it again
// changes nothing, so it is safe at every start.
func (a *App) Seed(ctx context.Context, cfg config.Config) error {
	// Several copies of the API may start together. The lock lets one seed at a time.
	conn, err := a.db.Acquire(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()
	if _, err := conn.Exec(ctx, `SELECT pg_advisory_lock(hashtext('seed'))`); err != nil {
		return err
	}
	defer conn.Exec(context.WithoutCancel(ctx), `SELECT pg_advisory_unlock(hashtext('seed'))`)

	// 1. The supplied dataset first, so it gets the lowest IDs.
	for _, file := range []struct {
		name, prefix, source string
		data                 []byte
	}{
		{"official dataset", "markora", "official", seed.Official},
		{"sample questions", "sample", "sample", seed.Sample},
		{"past BCS questions", "past", "past", seed.Past},
	} {
		res, err := a.catalog.Import(ctx, uuid.Nil, bytes.NewReader(file.data), file.prefix, file.source)
		if err != nil {
			return fmt.Errorf("import %s: %w", file.name, err)
		}
		for _, bad := range res.Errors {
			slog.Warn("bad row", "file", file.name, "line", bad.Line, "message", bad.Message)
		}
		slog.Info("imported "+file.name, "added", res.Added, "already_there", res.Skipped, "bad_rows", len(res.Errors))
	}
	// 2. One simple example for each official question.
	rows, err := csv.NewReader(bytes.NewReader(seed.Examples)).ReadAll()
	if err != nil {
		return fmt.Errorf("read examples: %w", err)
	}
	examples := map[string]string{}
	for _, row := range rows[1:] { // the first row is the header
		examples[row[0]] = row[1]
	}
	if err := a.catalog.AddExamples(ctx, examples); err != nil {
		return err
	}
	// 3. Pages where learners can check and deepen the answers.
	rows, err = csv.NewReader(bytes.NewReader(seed.Sources)).ReadAll()
	if err != nil {
		return fmt.Errorf("read sources: %w", err)
	}
	sources := map[string][]contracts.Source{}
	for _, row := range rows[1:] {
		sources[row[0]] = append(sources[row[0]], contracts.Source{Title: row[1], Publisher: row[2], URL: row[3]})
	}
	if err := a.catalog.AddSources(ctx, sources); err != nil {
		return err
	}
	return a.seedAccounts(ctx, cfg)
}

// seedAccounts creates one login per role for reviewers and testers. At every start it also
// repairs them, so nobody can lock the others out for long. A new SEED_DEMO_PASSWORD takes
// effect at the next start.
func (a *App) seedAccounts(ctx context.Context, cfg config.Config) error {
	password := cfg.SeedDemoPassword
	if password == "" {
		if cfg.Production { // a public site must never get a well-known password by accident
			slog.Warn("no demo accounts created, because SEED_DEMO_PASSWORD is not set")
			return nil
		}
		password = "Demo12345" // for your own computer only
	}
	if len(password) < 8 {
		return errors.New("SEED_DEMO_PASSWORD must have at least 8 characters")
	}
	var adminID uuid.UUID
	for _, u := range []struct{ name, email, role string }{
		{"Demo Admin", identity.SharedAdmin, session.RoleAdmin},
		{"Demo Free Learner", identity.SharedFree, session.RoleLearner},
		{"Demo Pro Learner", identity.SharedPro, session.RoleLearner},
	} {
		id, created, err := identity.EnsureUser(ctx, a.db, u.name, u.email, password, u.role)
		if err != nil {
			return fmt.Errorf("create %s: %w", u.email, err)
		}
		if u.role == session.RoleAdmin {
			adminID = id
		}
		if u.email == identity.SharedPro {
			pro, err := a.billing.IsPro(ctx, id)
			if err == nil && !pro { // new, or somebody ended it
				err = a.billing.Grant(ctx, adminID, id, 365)
			}
			if err == nil && created {
				err = a.seedHistory(ctx, id)
			}
			if err != nil {
				return err
			}
		}
		if created {
			slog.Info("created demo account", "email", u.email)
		}
	}
	// A partner code, so the discount can be tried. Only added when it is missing.
	codes, err := a.billing.Coupons(ctx)
	if err != nil || len(codes) > 0 {
		return err
	}
	_, err = a.billing.SaveCoupon(ctx, adminID, billing.Coupon{Code: "COACH20", PartnerName: "Demo Coaching Centre", PercentOff: 20, CommissionPercent: 15, IsActive: true})
	return err
}

// seedHistory lets the demo Pro learner take a few exams, so the progress pages are
// not empty in a review. The exams run through the normal exam service. Afterwards
// only their dates are moved, one day apart.
func (a *App) seedHistory(ctx context.Context, userID uuid.UUID) error {
	const exams = 6
	for n := range exams {
		mode := contracts.ModeQuickRun
		if n%3 == 2 {
			mode = contracts.ModeFullMock
		}
		id, _, err := a.exam.Start(ctx, userID, exam.StartInput{Mode: mode})
		if err != nil {
			return err
		}
		// Correct answers are read from the database, because the API never sends them.
		rows, err := a.db.Query(ctx, `SELECT aq.position, aq.correct_option, t.subject_id FROM attempt_questions aq
			JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id WHERE aq.attempt_id = $1`, id)
		if err != nil {
			return err
		}
		var changes []exam.Change
		for rows.Next() {
			var position, subject int
			var correct string
			if err := rows.Scan(&position, &correct, &subject); err != nil {
				rows.Close()
				return err
			}
			skill := 0.5 + 0.06*float64(n) + 0.04*float64(subject%4) // improves a little with each exam
			guess := rand.Float64() < 0.2
			if guess {
				skill = 0.3
			} else if rand.Float64() < 0.1 {
				continue // leave some questions empty
			}
			choice := correct
			if rand.Float64() > skill {
				choice = string("ABCD"[(int(correct[0]-'A')+1+rand.IntN(3))%4]) // one of the three wrong options
			}
			changes = append(changes, exam.Change{Position: position, Selected: &choice, Guess: guess, Marked: rand.Float64() < 0.04, Seq: 1})
		}
		if err := rows.Err(); err != nil {
			return err
		}
		if err := a.exam.Submit(ctx, userID, id, changes); err != nil {
			return err
		}
		back := time.Duration(exams-1-n) * 24 * time.Hour
		if _, err := a.db.Exec(ctx, `UPDATE attempts SET started_at = started_at - $2::interval - interval '25 minutes',
			expires_at = expires_at - $2::interval, submitted_at = submitted_at - $2::interval WHERE id = $1`, id, back); err != nil {
			return err
		}
	}
	slog.Info("created demo history", "exams", exams)
	return nil
}
