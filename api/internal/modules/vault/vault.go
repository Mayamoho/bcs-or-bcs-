// Package vault owns the Mistake Vault: questions a learner missed and must master.
package vault

import (
	"cmp"
	"context"
	"net/http"
	"slices"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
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
	_, err = tx.Exec(ctx, `UPDATE vault_items v SET correct_streak = v.correct_streak + 1, last_seen_at = now(),
			status = CASE WHEN v.correct_streak + 1 >= $4 THEN 'mastered'::vault_status ELSE 'active' END,
			mastered_at = CASE WHEN v.correct_streak + 1 >= $4 THEN now() END
		FROM unnest($2::bigint[], $3::bool[]) AS x(id, correct)
		WHERE v.user_id = $1 AND v.question_id = x.id AND x.correct AND v.status = 'active'`, a.UserID, ids, correct, target)
	return err
}

// DueQuestions returns active questions, those not seen for the longest time first.
func (s *Service) DueQuestions(ctx context.Context, userID uuid.UUID, limit int) ([]int64, error) {
	rows, err := s.db.Query(ctx, `SELECT question_id FROM vault_items WHERE user_id = $1 AND status = 'active' ORDER BY last_seen_at, question_id`, userID)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return nil, err
	}
	index, err := s.bank.Index(ctx)
	if err != nil {
		return nil, err
	}
	usable := make(map[int64]bool, len(index)) // leave out questions an admin deleted
	for _, q := range index {
		usable[q.ID] = true
	}
	ids = slices.DeleteFunc(ids, func(id int64) bool { return !usable[id] })
	return ids[:min(limit, len(ids))], nil
}

// Item is one question in the vault. It has no answer, so a retry stays honest.
type Item struct {
	QuestionID    int64      `json:"question_id"`
	Subject       string     `json:"subject"`
	SubjectBn     string     `json:"subject_bn"`
	Topic         string     `json:"topic"`
	Body          string     `json:"body"`
	CorrectStreak int        `json:"correct_streak"`
	WrongCount    int        `json:"wrong_count"`
	SkippedCount  int        `json:"skipped_count"`
	LastSeenAt    time.Time  `json:"last_seen_at"`
	MasteredAt    *time.Time `json:"mastered_at"`
}

// Page is the vault screen.
type Page struct {
	Active   int              `json:"active"`
	Mastered int              `json:"mastered"`
	Target   int              `json:"mastery_target"`
	List     httpx.List[Item] `json:"list"`
}

// List returns counts and one page of questions.
func (s *Service) List(ctx context.Context, userID uuid.UUID, status string, p httpx.Page) (Page, error) {
	if status != "mastered" {
		status = "active"
	}
	out := Page{Target: s.settings.Int(ctx, "vault_mastery_target", defaultTarget)}
	err := s.db.QueryRow(ctx, `SELECT count(*) FILTER (WHERE status = 'active'), count(*) FILTER (WHERE status = 'mastered')
		FROM vault_items WHERE user_id = $1`, userID).Scan(&out.Active, &out.Mastered)
	if err != nil {
		return out, err
	}
	rows, err := s.db.Query(ctx, `SELECT question_id, correct_streak, wrong_count, skipped_count, last_seen_at, mastered_at FROM vault_items
		WHERE user_id = $1 AND status = $2::vault_status ORDER BY wrong_count + skipped_count DESC, last_seen_at DESC, question_id LIMIT $3 OFFSET $4`,
		userID, status, p.Size, p.Offset())
	if err != nil {
		return out, err
	}
	items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Item, error) {
		var x Item
		err := row.Scan(&x.QuestionID, &x.CorrectStreak, &x.WrongCount, &x.SkippedCount, &x.LastSeenAt, &x.MasteredAt)
		return x, err
	})
	if err != nil {
		return out, err
	}
	ids := make([]int64, len(items))
	for i, x := range items {
		ids[i] = x.QuestionID
	}
	questions, err := s.bank.LoadAll(ctx, ids) // the text belongs to the catalog module
	if err != nil {
		return out, err
	}
	for i := range items {
		q := questions[items[i].QuestionID]
		items[i].Subject, items[i].SubjectBn, items[i].Topic, items[i].Body = q.SubjectName, q.SubjectNameBn, q.Topic, q.Body
	}
	total := out.Active
	if status == "mastered" {
		total = out.Mastered
	}
	out.List = httpx.NewList(items, total, p)
	return out, nil
}

// Handler exposes the service over HTTP. Retrying uses the normal exam routes.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/vault", httpx.Handle(func(w http.ResponseWriter, r *http.Request) error {
		page, err := h.svc.List(r.Context(), session.From(r.Context()).UserID, r.URL.Query().Get("status"), httpx.ReadPage(r))
		if err != nil {
			return err
		}
		return httpx.JSON(w, http.StatusOK, page)
	}))
}
