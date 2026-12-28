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
	Goal     contracts.Goal
	Language string
}

// AskRequest is a question that the learner typed, with the same anonymous numbers.
type AskRequest struct {
	StrategyRequest
	Question string
}

// Reply answers a typed question. The exercise that fits lets the learner act at once.
type Reply struct {
	Answer    string `json:"answer"`
	Mode      string `json:"mode"` // an exam mode, "cards", or empty
	SubjectID int    `json:"subject_id"`
}

// GoalView compares the learner's aim with today.
type GoalView struct {
	Now      float64 `json:"now"` // the score to expect in the real exam
	Target   int     `json:"target"`
	DaysLeft int     `json:"days_left"` // -1 = the date is not known
	PerWeek  float64 `json:"per_week"`  // marks to win each week, 0 without a date
	Text     string  `json:"text"`
}

// Finding is one habit that wins or loses marks, with its number and what to do.
type Finding struct {
	Key    string `json:"key"`
	Title  string `json:"title"`
	Value  string `json:"value"`
	Level  string `json:"level"` // good, watch or bad
	Detail string `json:"detail"`
	Action string `json:"action"`
}

// TopicPoint is a topic of a weak subject.
type TopicPoint struct {
	TopicID int    `json:"topic_id"`
	Name    string `json:"name"`
	Right   int    `json:"right"`
	Total   int    `json:"total"`
}

// Point is a weak subject: its name, one or two sentences, and the numbers behind them.
type Point struct {
	Title     string       `json:"title"`
	Detail    string       `json:"detail"`
	Method    string       `json:"method"` // how to study this subject
	SubjectID int          `json:"subject_id"`
	Accuracy  float64      `json:"accuracy"`
	Marks     int          `json:"marks"`          // of the real exam
	AtStake   float64      `json:"marks_at_stake"` // missing to full marks
	Gain      float64      `json:"gain"`           // marks that ten points more accuracy bring
	Topics    []TopicPoint `json:"topics"`         // the weakest first
}

// Step is one part of a study day.
type Step struct {
	Kind      string `json:"kind"` // read, cards, practice, vault, past, run, mock or review
	Minutes   int    `json:"minutes"`
	Text      string `json:"text"`
	Mode      string `json:"mode"` // the exam mode to start, or empty
	SubjectID int    `json:"subject_id"`
	TopicID   int    `json:"topic_id"`
}

// DayPlan is one day of the study plan.
type DayPlan struct {
	Day   int    `json:"day"`
	Focus string `json:"focus"`
	Topic string `json:"topic"` // of a learning day, otherwise empty
	Task  string `json:"task"`
	Steps []Step `json:"steps"` // they fill the minutes the learner has
}

// Strategy is a personal study plan for seven days.
type Strategy struct {
	Headline   string    `json:"headline"`
	Note       string    `json:"note"` // a short letter that connects goal and findings
	Goal       GoalView  `json:"goal"`
	Findings   []Finding `json:"findings"`
	Weaknesses []Point   `json:"weaknesses"`
	Strengths  []string  `json:"strengths"`
	DailyPlan  []DayPlan `json:"daily_plan"`
	ExamTactic string    `json:"exam_tactic"`
}

// Provider can answer all kinds of question. Gemini and the built-in coach both
// implement it, so the service does not know which one it is talking to.
type Provider interface {
	Name() string
	Explain(ctx context.Context, r ExplainRequest) (Explanation, error)
	Strategy(ctx context.Context, r StrategyRequest) (Strategy, error)
	Ask(ctx context.Context, r AskRequest) (Reply, error)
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

// maxLetter is the limit for the two longer texts: the note of the coach and an answer.
const maxLetter = 1200

// ok checks that a text is present, readable and not too long to show on a phone.
func ok(texts ...string) bool {
	for _, t := range texts {
		if !readable(t, maxText) {
			return false
		}
	}
	return true
}

// readable checks one text against its own limit.
func readable(t string, limit int) bool {
	return strings.TrimSpace(t) != "" && utf8.RuneCountInString(t) <= limit && !strings.ContainsFunc(t, foreign)
}

// speaks tells whether each text is written in the chosen language. A Bangla text may hold many
// English words, for example about grammar, but never only English ones.
func speaks(language string, texts ...string) bool {
	script := unicode.Latin
	if language == "bn" {
		script = unicode.Bengali
	}
	for _, t := range texts {
		letters := 0
		for _, r := range t {
			if unicode.IsLetter(r) && unicode.Is(script, r) {
				letters++
			}
		}
		if letters < 5 {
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
	if !ok(s.Headline, s.ExamTactic, s.Goal.Text) || !readable(s.Note, maxLetter) || len(s.Findings) == 0 || len(s.Weaknesses) == 0 || len(s.Weaknesses) > 6 || len(s.Strengths) > 6 || len(s.DailyPlan) != 7 {
		return errBadOutput
	}
	for _, w := range s.Weaknesses {
		if !ok(w.Title, w.Detail, w.Method) {
			return errBadOutput
		}
	}
	for i, d := range s.DailyPlan {
		if d.Day != i+1 || !ok(d.Focus, d.Task) || len(d.Steps) == 0 {
			return errBadOutput
		}
	}
	return nil
}
