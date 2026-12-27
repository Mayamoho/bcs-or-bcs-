package exam

import (
	"context"
	"math/rand/v2"
	"net/http"
	"slices"
	"time"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Visitors can answer real questions before they create an account. Nothing about them
// is stored. Only the 50 supplied questions are open here, so the rest of the bank and
// all running exams stay secret.

// DemoQuestion is a question without its answer.
type DemoQuestion struct {
	ID        int64             `json:"id"`
	Subject   string            `json:"subject"`
	SubjectBn string            `json:"subject_bn"`
	Body      string            `json:"body"`
	Options   map[string]string `json:"options"`
}

// DemoAnswer is what a visitor chose. null means skipped.
type DemoAnswer struct {
	ID       int64   `json:"id"`
	Selected *string `json:"selected_option"`
}

// DemoItem explains one question after it was answered.
type DemoItem struct {
	ID            int64  `json:"id"`
	Correct       string `json:"correct_option"`
	Explanation   string `json:"explanation"`
	SimpleExample string `json:"simple_example"`
}

// DemoResult is marked with the same rules as a Quick Commute Run.
type DemoResult struct {
	Score      float64    `json:"score"`
	FullMarks  float64    `json:"full_marks"`
	Percentage float64    `json:"percentage"`
	Passed     bool       `json:"passed"`
	Correct    int        `json:"correct"`
	Wrong      int        `json:"wrong"`
	Skipped    int        `json:"skipped"`
	Items      []DemoItem `json:"items"`
}

// DemoQuestions picks one supplied question from every subject, in random order, so each
// visit shows other questions.
func (s *Service) DemoQuestions(ctx context.Context) ([]DemoQuestion, error) {
	refs, err := s.bank.Official(ctx)
	if err != nil {
		return nil, err
	}
	refs = slices.Clone(refs) // the list is shared through the cache, so shuffle a copy
	rand.Shuffle(len(refs), func(i, j int) { refs[i], refs[j] = refs[j], refs[i] })
	var ids []int64
	taken := map[int]bool{}
	for _, r := range refs {
		if !taken[r.SubjectID] { // the first one of each subject
			taken[r.SubjectID] = true
			ids = append(ids, r.ID)
		}
	}
	questions, err := s.bank.LoadAll(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]DemoQuestion, 0, len(ids))
	for _, id := range ids {
		q := questions[id]
		out = append(out, DemoQuestion{ID: id, Subject: q.SubjectName, SubjectBn: q.SubjectNameBn, Body: q.Body,
			Options: map[string]string{"A": q.OptionA, "B": q.OptionB, "C": q.OptionC, "D": q.OptionD}})
	}
	return out, nil
}

// DemoCheck marks the answers of a visitor and explains them.
func (s *Service) DemoCheck(ctx context.Context, answers []DemoAnswer) (DemoResult, error) {
	var out DemoResult
	if len(answers) == 0 || len(answers) > 10 {
		return out, apperr.Validation(map[string]string{"answers": "Send 1 to 10 answers."})
	}
	refs, err := s.bank.Official(ctx)
	if err != nil {
		return out, err
	}
	ids := make([]int64, len(answers))
	for i, a := range answers {
		if a.Selected != nil && !slices.Contains([]string{"A", "B", "C", "D"}, *a.Selected) {
			return out, apperr.Validation(map[string]string{"selected_option": "Choose A, B, C, D or nothing."})
		}
		if !slices.ContainsFunc(refs, func(r contracts.QuestionRef) bool { return r.ID == a.ID }) {
			return out, apperr.NotFound("This question") // also for questions that are not open to visitors
		}
		ids[i] = a.ID
	}
	questions, err := s.bank.LoadAll(ctx, ids)
	if err != nil {
		return out, err
	}
	cfg, err := s.config(ctx, contracts.ModeQuickRun)
	if err != nil {
		return out, err
	}
	sheet := make([]Answer, len(answers))
	for i, a := range answers {
		q := questions[a.ID]
		sheet[i] = Answer{Correct: q.Correct, Selected: a.Selected}
		out.Items = append(out.Items, DemoItem{ID: a.ID, Correct: q.Correct, Explanation: q.Explanation, SimpleExample: q.SimpleExample})
	}
	o := Mark(sheet, Rules{MarksCorrect: cfg.MarksCorrect, MarksWrong: cfg.MarksWrong, PassPercent: cfg.PassPercent})
	out.Score, out.FullMarks = float64(o.Score)/100, float64(len(sheet)*cfg.MarksCorrect)/100
	out.Percentage, out.Passed = o.Percentage, o.Passed
	out.Correct, out.Wrong, out.Skipped = o.Correct, o.Wrong, o.Skipped
	return out, nil
}

// allowDemo keeps robots from using the open questions as a free service.
func (s *Service) allowDemo(ctx context.Context) error {
	return httpx.Allow(ctx, s.cache, "demo:"+httpx.ClientIP(ctx), 120, time.Minute)
}

// demoQuestions answers GET /demo/questions. No login is needed.
func (h *Handler) demoQuestions(w http.ResponseWriter, r *http.Request) error {
	if err := h.svc.allowDemo(r.Context()); err != nil {
		return err
	}
	list, err := h.svc.DemoQuestions(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]any{"questions": list})
}

// demoCheck answers POST /demo/check. No login is needed.
func (h *Handler) demoCheck(w http.ResponseWriter, r *http.Request) error {
	if err := h.svc.allowDemo(r.Context()); err != nil {
		return err
	}
	var in struct {
		Answers []DemoAnswer `json:"answers"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	res, err := h.svc.DemoCheck(r.Context(), in.Answers)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, res)
}
