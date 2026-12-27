// Package vault owns the Mistake Vault: questions a learner missed and must master.
package vault

import (
	"cmp"
	"context"
	"slices"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// defaultTarget is used when the setting cannot be read.
const defaultTarget = 2

// Service keeps the vault up to date and lists it.
type Service struct {
	db       *pgxpool.Pool
	bank     contracts.QuestionBank
	settings contracts.Settings
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, bank contracts.QuestionBank, settings contracts.Settings) *Service {
	return &Service{db: db, bank: bank, settings: settings}
}

// OnAttemptFinished updates the vault after every exam. It runs in the exam's own
// transaction, so a result can never exist without its vault update.
//
// Rules: a missed question becomes active with a streak of 0. A correct answer
// adds 1 to the streak of an active question, and reaching the target masters it.
func (s *Service) OnAttemptFinished(ctx context.Context, tx pgx.Tx, a contracts.FinishedAttempt) error {
	// Always touch rows in the same order. Two exams of one learner that end at the
	// same moment could otherwise wait for each other forever (a deadlock).
	items := slices.Clone(a.Items)
	slices.SortFunc(items, func(x, y contracts.FinishedItem) int { return cmp.Compare(x.QuestionID, y.QuestionID) })
	ids, correct, skipped := make([]int64, len(items)), make([]bool, len(items)), make([]bool, len(items))
	for i, x := range items {
		ids[i], correct[i], skipped[i] = x.QuestionID, x.Correct, x.Skipped
	}
	if _, err := tx.Exec(ctx, `SELECT 1 FROM vault_items WHERE user_id = $1 AND question_id = ANY($2) ORDER BY question_id FOR UPDATE`, a.UserID, ids); err != nil {
		return err
	}
	// 1. Missed questions: add them, or make them active again.
	_, err := tx.Exec(ctx, `INSERT INTO vault_items (user_id, question_id, wrong_count, skipped_count)
		SELECT $1, x.id, (NOT x.skipped)::int, x.skipped::int FROM unnest($2::bigint[], $3::bool[], $4::bool[]) AS x(id, correct, skipped)
		WHERE NOT x.correct ORDER BY x.id
		ON CONFLICT (user_id, question_id) DO UPDATE SET status = 'active', correct_streak = 0, mastered_at = NULL, last_seen_at = now(),
			wrong_count = vault_items.wrong_count + EXCLUDED.wrong_count, skipped_count = vault_items.skipped_count + EXCLUDED.skipped_count`,
		a.UserID, ids, correct, skipped)
	if err != nil {
		return err
	}
	// 2. Correct answers: one step closer to mastered. Questions that were never
	// missed have no row here, so nothing happens for them.
	target := max(s.settings.Int(ctx, "vault_mastery_target", defaultTarget), 1)
	if _, err = tx.Exec(ctx, `UPDATE vault_items v SET correct_streak = v.correct_streak + 1, last_seen_at = now(),
			status = CASE WHEN v.correct_streak + 1 >= $4 THEN 'mastered'::vault_status ELSE 'active' END,
			mastered_at = CASE WHEN v.correct_streak + 1 >= $4 THEN now() END
		FROM unnest($2::bigint[], $3::bool[]) AS x(id, correct)
		WHERE v.user_id = $1 AND v.question_id = x.id AND x.correct AND v.status = 'active'`, a.UserID, ids, correct, target); err != nil {
		return err
	}
	// 3. Marked questions are kept until the learner removes them, right or wrong.
	var marked []int64
	for _, x := range items {
		if x.Marked {
			marked = append(marked, x.QuestionID)
		}
	}
	_, err = tx.Exec(ctx, `INSERT INTO saved_questions (user_id, question_id) SELECT $1, id FROM unnest($2::bigint[]) AS id ORDER BY id
		ON CONFLICT (user_id, question_id) DO UPDATE SET saved_at = now()`, a.UserID, marked)
	return err
}
