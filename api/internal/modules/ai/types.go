// Package ai owns the AI Coach: simple explanations and study strategies. It works
// with Google Gemini when a key is set and with a built-in coach when it is not.
package ai

import (
	"context"
	"errors"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// Skipped marks a question the learner did not answer.
const Skipped = "-"

// ExplainRequest is everything a provider needs for an explanation. It holds no
// personal data on purpose.
type ExplainRequest struct {
	Question contracts.Question
	Selected string // A to D, or Skipped
	Language string // "bn" or "en"
}

// Explanation is the answer to "Explain Simply".
type Explanation struct {
	Summary    string `json:"summary"`
	WhyCorrect string `json:"why_correct"`
	WhyWrong   string `json:"why_wrong"`
	Example    string `json:"example"`
	MemoryTip  string `json:"memory_tip"`
}

// StrategyRequest holds anonymous numbers only.
type StrategyRequest struct {
	Stats    contracts.LearnerStats
	Language string
}

// Point is a weak subject: its name, one or two sentences, and the numbers behind them.
type Point struct {
	Title     string  `json:"title"`
	Detail    string  `json:"detail"`
	SubjectID int     `json:"subject_id"`
	Accuracy  float64 `json:"accuracy"`
	AtStake   float64 `json:"marks_at_stake"`
}

// DayPlan is one day of the study plan.
type DayPlan struct {
	Day   int    `json:"day"`
	Focus string `json:"focus"`
	Task  string `json:"task"`
	// The exercise of the day, so the app can start it with one tap.
	Mode      string `json:"mode"`
	SubjectID int    `json:"subject_id"` // 0 = all subjects
}

// Strategy is a personal study plan for seven days.
type Strategy struct {
	Headline   string    `json:"headline"`
	Weaknesses []Point   `json:"weaknesses"`
	Strengths  []string  `json:"strengths"`
	DailyPlan  []DayPlan `json:"daily_plan"`
	ExamTactic string    `json:"exam_tactic"`
}

// Provider can answer both kinds of question. Gemini and the built-in coach both
// implement it, so the service does not know which one it is talking to.
type Provider interface {
	Name() string
	Explain(ctx context.Context, r ExplainRequest) (Explanation, error)
	Strategy(ctx context.Context, r StrategyRequest) (Strategy, error)
}

// errBadOutput means a provider answered, but not in the shape we need.
var errBadOutput = errors.New("the AI answer has missing, oversized or unreadable fields")

// maxText is the longest text of one field. Good answers need about half of it; longer
// ones ramble, and then the built-in coach is the better choice.
const maxText = 500

// foreign finds letters that do not belong in our answers. The small model once put
// Japanese letters into a Bangla word.
func foreign(r rune) bool {
	return unicode.IsLetter(r) && !unicode.In(r, unicode.Bengali, unicode.Latin, unicode.Greek, unicode.Common)
}

// ok checks that a text is present, readable and not too long to show on a phone.
func ok(texts ...string) bool {
	for _, t := range texts {
		if strings.TrimSpace(t) == "" || utf8.RuneCountInString(t) > maxText || strings.ContainsFunc(t, foreign) {
			return false
		}
	}
	return true
}

// check never trusts a model: every field must be there.
func (e Explanation) check() error {
	if !ok(e.Summary, e.WhyCorrect, e.WhyWrong, e.Example, e.MemoryTip) {
		return errBadOutput
	}
	return nil
}

// check also requires a plan for exactly seven days.
func (s Strategy) check() error {
	if !ok(s.Headline, s.ExamTactic) || len(s.Weaknesses) == 0 || len(s.Weaknesses) > 6 || len(s.Strengths) > 6 || len(s.DailyPlan) != 7 {
		return errBadOutput
	}
	for _, w := range s.Weaknesses {
		if !ok(w.Title, w.Detail) {
			return errBadOutput
		}
	}
	for i, d := range s.DailyPlan {
		if d.Day != i+1 || !ok(d.Focus, d.Task) {
			return errBadOutput
		}
	}
	return nil
}
