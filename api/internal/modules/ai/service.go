package ai

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/sync/singleflight"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

const (
	minAnswered  = 10 // fewer answers say too little about a learner
	defaultLimit = 30 // requests per day when the setting cannot be read
)

// Service checks access, uses stored answers and asks the provider chain.
type Service struct {
	db       *pgxpool.Pool
	chain    *Chain
	stats    contracts.StatsSource
	goals    contracts.GoalSource
	bank     contracts.QuestionBank
	plan     contracts.Entitlements
	settings contracts.Settings
	recorder contracts.Recorder
	flight   singleflight.Group // the same question at the same moment is asked once
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, chain *Chain, stats contracts.StatsSource, goals contracts.GoalSource, bank contracts.QuestionBank, plan contracts.Entitlements,
	settings contracts.Settings, rec contracts.Recorder) *Service {
	return &Service{db: db, chain: chain, stats: stats, goals: goals, bank: bank, plan: plan, settings: settings, recorder: rec}
}

// Answer adds the origin to an answer: "gemini" or "coach". Sources are pages where a learner
// can read more. They come from the question bank, where people chose and checked them. We do
// not ask the AI for links, because models often invent addresses that do not exist.
type Answer[T any] struct {
	Origin  string             `json:"origin"`
	Content T                  `json:"content"`
	Sources []contracts.Source `json:"sources,omitempty"`
}

// requirePro refuses Free learners with a reason.
func (s *Service) requirePro(ctx context.Context, userID uuid.UUID) error {
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil || pro {
		return err
	}
	s.recorder.Event(ctx, userID, "limit_reached", "ai")
	return apperr.ProRequired("The AI Coach is part of Pro.")
}

// language accepts "bn" and uses English for anything else.
func language(code string) string {
	if code == "bn" {
		return "bn"
	}
	return "en"
}

// Explain explains one missed question from a finished exam.
func (s *Service) Explain(ctx context.Context, userID, attemptID uuid.UUID, position int, lang string) (Answer[Explanation], error) {
	var none Answer[Explanation]
	if err := s.requirePro(ctx, userID); err != nil {
		return none, err
	}
	// The question comes from the learner's own exam, so nobody can use this route
	// to read answers of questions they have not taken.
	questionID, selected, err := s.stats.MissedAnswer(ctx, userID, attemptID, position)
	if err != nil {
		return none, err
	}
	lang = language(lang)
	key := fmt.Sprintf("%d:%s:%s", questionID, selected, lang)
	result, err, _ := s.flight.Do(key, func() (any, error) {
		return s.explain(context.WithoutCancel(ctx), userID, questionID, selected, lang)
	})
	if err != nil {
		return none, err
	}
	return result.(Answer[Explanation]), nil
}

// explain looks for a stored answer first, then asks the chain and stores what Gemini wrote.
func (s *Service) explain(ctx context.Context, userID uuid.UUID, questionID int64, selected, lang string) (Answer[Explanation], error) {
	var out Answer[Explanation]
	var raw []byte
	questions, err := s.bank.LoadAll(ctx, []int64{questionID})
	if err != nil {
		return out, err
	}
	out.Sources = questions[questionID].Sources
	err = s.db.QueryRow(ctx, `SELECT provider, content FROM ai_explanations WHERE question_id = $1 AND selected_option = $2 AND language = $3 AND version = $4`,
		questionID, selected, lang, explainVersion).Scan(&out.Origin, &raw)
	if err == nil && json.Unmarshal(raw, &out.Content) == nil {
		return out, nil // another learner made the same mistake before: free and instant
	}
	if err != nil && !database.IsNoRows(err) {
		return out, err
	}
	allowed, err := s.takeQuota(ctx, userID)
	if err != nil {
		return out, err
	}
	req := ExplainRequest{Question: questions[questionID], Selected: selected, Language: lang}
	out.Content, out.Origin, err = run(ctx, s.chain, allowed, func(p Provider) (Explanation, error) { return p.Explain(ctx, req) })
	if err != nil || out.Origin == (Coach{}).Name() {
		return out, err // built-in answers are not stored, so a key added later takes effect at once
	}
	raw, err = json.Marshal(out.Content)
	if err != nil {
		return out, err
	}
	_, err = s.db.Exec(ctx, `INSERT INTO ai_explanations (question_id, selected_option, language, provider, content, version) VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (question_id, selected_option, language) DO UPDATE SET provider = EXCLUDED.provider, content = EXCLUDED.content, version = EXCLUDED.version, created_at = now()`,
		questionID, selected, lang, out.Origin, raw, explainVersion)
	return out, err
}

// learner collects what the coach needs to know: results, habits and the goal. All of it is
// anonymous. It refuses Free learners and learners without enough answers.
func (s *Service) learner(ctx context.Context, userID uuid.UUID, lang string) (StrategyRequest, error) {
	out := StrategyRequest{Language: language(lang)}
	err := s.requirePro(ctx, userID)
	if err != nil {
		return out, err
	}
	if out.Stats, err = s.stats.Learner(ctx, userID); err != nil {
		return out, err
	}
	if out.Stats.Answered < minAnswered {
		return out, apperr.Conflict("NOT_ENOUGH_DATA", "Answer at least 10 questions first, so the coach has something to work with.")
	}
	out.Goal, err = s.goals.Goal(ctx, userID)
	return out, err
}

// maxQuestion is the longest question a learner can type.
const maxQuestion = 300

// Ask answers a question that the learner typed. Nothing of it is stored.
func (s *Service) Ask(ctx context.Context, userID uuid.UUID, question, lang string) (Answer[Reply], error) {
	var out Answer[Reply]
	question = strings.TrimSpace(question)
	if n := utf8.RuneCountInString(question); n < 3 || n > maxQuestion {
		return out, apperr.Validation(map[string]string{"question": fmt.Sprintf("Write a question with 3 to %d characters.", maxQuestion)})
	}
	req, err := s.learner(ctx, userID, lang)
	if err != nil {
		return out, err
	}
	allowed, err := s.takeQuota(ctx, userID)
	if err != nil {
		return out, err
	}
	ask := AskRequest{StrategyRequest: req, Question: question}
	out.Content, out.Origin, err = run(ctx, s.chain, allowed, func(p Provider) (Reply, error) { return p.Ask(ctx, ask) })
	return out, err
}

// Strategy returns a study plan based on the learner's latest exams.
func (s *Service) Strategy(ctx context.Context, userID uuid.UUID, lang string) (Answer[Strategy], error) {
	var out Answer[Strategy]
	req, err := s.learner(ctx, userID, lang)
	if err != nil {
		return out, err
	}
	lang = req.Language
	data, err := json.Marshal(req)
	if err != nil {
		return out, err
	}
	sum := sha256.Sum256(data) // the same results and the same goal always give the same key
	hash := hex.EncodeToString(sum[:])
	var raw []byte
	err = s.db.QueryRow(ctx, `SELECT provider, content FROM ai_strategies WHERE user_id = $1 AND stats_hash = $2 AND language = $3 AND version = $4`,
		userID, hash, lang, planVersion).Scan(&out.Origin, &raw)
	if err == nil && json.Unmarshal(raw, &out.Content) == nil {
		return out, nil // nothing changed since the last plan
	}
	if err != nil && !database.IsNoRows(err) {
		return out, err
	}
	allowed, err := s.takeQuota(ctx, userID)
	if err != nil {
		return out, err
	}
	out.Content, out.Origin, err = run(ctx, s.chain, allowed, func(p Provider) (Strategy, error) { return p.Strategy(ctx, req) })
	if out.Content.Strengths == nil {
		out.Content.Strengths = []string{} // never null for the web app
	}
	if err != nil || out.Origin == (Coach{}).Name() {
		return out, err
	}
	if raw, err = json.Marshal(out.Content); err != nil {
		return out, err
	}
	_, err = s.db.Exec(ctx, `INSERT INTO ai_strategies (user_id, stats_hash, language, provider, content, version) VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (user_id, stats_hash, language) DO UPDATE SET provider = EXCLUDED.provider, content = EXCLUDED.content, version = EXCLUDED.version, created_at = now()`,
		userID, hash, lang, out.Origin, raw, planVersion)
	return out, err
}

// takeQuota uses one external request of the day. When none is left the built-in
// coach answers, so a learner is never left without help.
func (s *Service) takeQuota(ctx context.Context, userID uuid.UUID) (bool, error) {
	limit := s.settings.Int(ctx, "ai_daily_limit", defaultLimit)
	if limit <= 0 || !s.chain.External() {
		return false, nil
	}
	// One statement checks and counts, so parallel requests cannot pass the limit.
	tag, err := s.db.Exec(ctx, `INSERT INTO ai_usage (user_id, day, calls) VALUES ($1, (now() AT TIME ZONE 'Asia/Dhaka')::date, 1)
		ON CONFLICT (user_id, day) DO UPDATE SET calls = ai_usage.calls + 1 WHERE ai_usage.calls < $2`, userID, limit)
	return tag.RowsAffected() == 1, err
}

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Post("/ai/explain", httpx.Handle(h.explain))
	r.Post("/ai/study-strategy", httpx.Handle(h.strategy))
	r.Post("/ai/ask", httpx.Handle(h.ask))
}

// explain answers POST /ai/explain.
func (h *Handler) explain(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		AttemptID uuid.UUID `json:"attempt_id"`
		Position  int       `json:"position"`
		Language  string    `json:"language"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	out, err := h.svc.Explain(r.Context(), session.From(r.Context()).UserID, in.AttemptID, in.Position, in.Language)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// ask answers POST /ai/ask.
func (h *Handler) ask(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Question string `json:"question"`
		Language string `json:"language"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	out, err := h.svc.Ask(r.Context(), session.From(r.Context()).UserID, in.Question, in.Language)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// strategy answers POST /ai/study-strategy.
func (h *Handler) strategy(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Language string `json:"language"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	out, err := h.svc.Strategy(r.Context(), session.From(r.Context()).UserID, in.Language)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}
