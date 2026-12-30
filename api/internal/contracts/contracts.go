// Package contracts lists everything one business module may ask of another.
// Modules import this package and never each other, which keeps them separate:
// any module could move to its own service by re-implementing its interface.
package contracts

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Exam modes, equal to the exam_mode type in the database.
const (
	ModeFullMock      = "full_mock"
	ModeQuickRun      = "quick_run"
	ModeDailyPractice = "daily_practice"
	ModeVaultRetry    = "vault_retry"
	ModePastBCS       = "past_bcs"
	ModeModelTest     = "model_test" // like the real preliminary: 200 questions in two hours
	ModeCustom        = "custom"     // a quiz that the learner puts together
	ModeChallenge     = "challenge"  // the same questions for two friends or more
)

// Modes lists all kinds of exam.
var Modes = []string{ModeFullMock, ModeQuickRun, ModeDailyPractice, ModeVaultRetry, ModePastBCS, ModeModelTest, ModeCustom, ModeChallenge}

// Subject is a syllabus subject with its weight in the 200-mark preliminary.
type Subject struct {
	ID            int    `json:"id"`
	Name          string `json:"name"`
	NameBn        string `json:"name_bn"`
	SyllabusMarks int    `json:"syllabus_marks"`
}

// QuestionRef is the small part of a question needed to pick an exam.
type QuestionRef struct {
	ID        int64 `json:"i"`
	SubjectID int   `json:"s"`
	TopicID   int   `json:"t"`
	BCS       int   `json:"b"` // the past BCS exam that asked this fact, or 0
}

// Topic is a part of a subject, for example Grammar.
type Topic struct {
	ID        int    `json:"id"`
	SubjectID int    `json:"subject_id"`
	Name      string `json:"name"`
	NameBn    string `json:"name_bn"`
}

// Source is a page that confirms the answer of a question.
type Source struct {
	Title     string `json:"title"`
	Publisher string `json:"publisher"`
	URL       string `json:"url"`
}

// Question is a full question including its answer. Never send it to a learner
// while an exam is running.
type Question struct {
	ID            int64
	SubjectID     int
	SubjectName   string
	SubjectNameBn string
	TopicID       int
	Topic         string
	TopicBn       string
	Body          string
	OptionA       string
	OptionB       string
	OptionC       string
	OptionD       string
	Correct       string
	Explanation   string
	SimpleExample string
	Language      string
	Source        string
	BCS           int // 46 = this fact was asked in the 46th BCS; 0 = not from a past exam
	Sources       []Source
}

// Option returns the text for a letter.
func (q Question) Option(letter string) string {
	return map[string]string{"A": q.OptionA, "B": q.OptionB, "C": q.OptionC, "D": q.OptionD}[letter]
}

// QuestionBank is provided by catalog.
type QuestionBank interface {
	Index(ctx context.Context) ([]QuestionRef, error)
	// Official returns only the supplied questions, which visitors may try without a login.
	Official(ctx context.Context) ([]QuestionRef, error)
	// LoadAll also returns deleted questions, because old papers still show them.
	LoadAll(ctx context.Context, ids []int64) (map[int64]Question, error)
	Subjects(ctx context.Context) ([]Subject, error)
	Topics(ctx context.Context) ([]Topic, error)
	// Search returns the questions that fit a text, the best first. It forgives spelling mistakes.
	Search(ctx context.Context, query string) ([]int64, error)
}

// Entitlements is provided by billing.
type Entitlements interface {
	IsPro(ctx context.Context, userID uuid.UUID) (bool, error)
}

// Settings is provided by admin.
type Settings interface {
	Int(ctx context.Context, key string, fallback int) int
}

// Recorder is provided by admin. It never fails the caller.
type Recorder interface {
	Event(ctx context.Context, userID uuid.UUID, name, detail string)
	Audit(ctx context.Context, actorID uuid.UUID, action, entity, entityID string)
}

// FinishedItem is one marked question of a finished attempt.
type FinishedItem struct {
	QuestionID int64
	Correct    bool
	Skipped    bool
	Marked     bool // Mark for Review
}

// FinishedAttempt is announced when an exam ends.
type FinishedAttempt struct {
	AttemptID uuid.UUID
	UserID    uuid.UUID
	Mode      string
	Items     []FinishedItem
}

// AttemptObserver reacts to a finished exam inside the same transaction, so the
// result and the reaction are saved together or not at all.
type AttemptObserver interface {
	OnAttemptFinished(ctx context.Context, tx pgx.Tx, a FinishedAttempt) error
}

// Sets of the vault: small groups of questions that belong together.
const (
	SetStubborn = "stubborn" // missed three times or more
	SetAlmost   = "almost"   // one right answer is missing
	SetSkipped  = "skipped"  // left empty, never answered wrong
	SetOld      = "old"      // not seen for a week
	SetSaved    = "saved"    // marked for review
)

// VaultScope is the part of the vault a learner wants to see or to retry. Zero values mean "any".
type VaultScope struct {
	SubjectID int
	Subjects  []int // several subjects at once
	TopicID   int
	Set       string
}

// VaultSource is provided by vault.
type VaultSource interface {
	DueQuestions(ctx context.Context, userID uuid.UUID, scope VaultScope, limit int) ([]int64, error)
}

// AttemptCloser is provided by exam. It ends an attempt whose time is over.
type AttemptCloser interface {
	CloseExpired(ctx context.Context, attemptID uuid.UUID) error
}

// FixedExams is provided by exam. It runs exams whose questions are chosen beforehand, so several
// learners can get the same ones.
type FixedExams interface {
	// PickQuestions chooses questions for a kind of exam, from one subject or from all (0).
	PickQuestions(ctx context.Context, mode string, subjectID, count int, topics []int) ([]int64, error)
	// StartFixed starts an exam with these questions. link runs in the same transaction, so the
	// exam and the note about it are saved together or not at all. While another exam of this
	// kind is running, the answer is the error EXAM_RUNNING.
	StartFixed(ctx context.Context, userID uuid.UUID, mode string, ids []int64, link func(ctx context.Context, tx pgx.Tx, attemptID uuid.UUID) error) (uuid.UUID, error)
	// Rules returns the number of questions and the time of a kind of exam.
	Rules(ctx context.Context, mode string) (questions, seconds int, err error)
}

// RunningPapers is provided by exam. Answers of these questions must stay secret for now.
type RunningPapers interface {
	RunningQuestions(ctx context.Context, userID uuid.UUID) ([]int64, error)
}

// Tally counts answers for one subject or topic.
type Tally struct {
	SubjectID     int     `json:"subject_id"`
	Subject       string  `json:"subject"`
	SubjectBn     string  `json:"subject_bn"`
	TopicID       int     `json:"topic_id,omitempty"`
	Topic         string  `json:"topic,omitempty"`
	TopicBn       string  `json:"topic_bn,omitempty"`
	SyllabusMarks int     `json:"syllabus_marks,omitempty"`
	Total         int     `json:"total"`
	Correct       int     `json:"correct"`
	Wrong         int     `json:"wrong"`
	Skipped       int     `json:"skipped"`
	Accuracy      float64 `json:"accuracy"`                 // correct / total, 0 to 1
	MarksAtStake  float64 `json:"marks_at_stake,omitempty"` // syllabus marks minus the marks to expect, with negative marking
	// Before is the accuracy in earlier exams, to see progress. It is null without earlier exams.
	Before *float64 `json:"before"`
}

// GuessReport says what guessing earned or cost.
type GuessReport struct {
	Guesses        int     `json:"guesses"`
	GuessCorrect   int     `json:"guess_correct"`
	GuessAccuracy  float64 `json:"guess_accuracy"`
	SureAnswers    int     `json:"sure_answers"`
	SureCorrect    int     `json:"sure_correct"`
	SureAccuracy   float64 `json:"sure_accuracy"`
	NetMarks       float64 `json:"net_marks"`        // marks earned by guesses
	BreakEven      float64 `json:"break_even"`       // accuracy at which a guess is worth zero
	Advice         string  `json:"advice"`           // keep, narrow, skip or none
	ScoreIfSkipped float64 `json:"score_if_skipped"` // score without the guesses
}

// Habits say how a learner works in exams, not what the learner knows.
type Habits struct {
	Pace       float64 `json:"pace_seconds"`    // for one question; the real exam gives 36
	TimeOuts   int     `json:"time_outs"`       // exams in which the time ran out
	SkipShare  float64 `json:"skip_share"`      // share of questions left empty
	MinusMarks float64 `json:"minus_per_100"`   // marks taken away for wrong answers in 100 questions
	Repeated   int     `json:"repeated_misses"` // questions missed in two exams or more
	ActiveDays int     `json:"active_days"`     // days with an exam in the last 14
}

// LearnerStats is the anonymous summary the AI coach works with.
type LearnerStats struct {
	Attempts int
	Answered int
	Total    int
	Subjects []Tally
	Topics   []Tally
	Guess    GuessReport
	Habits   Habits
	Expected float64 // the score to expect in the real 200-mark exam
}

// Goal is what a learner wants to reach and the time for it.
type Goal struct {
	TargetBCS int
	Score     int // out of 200
	Minutes   int // for studying each day
	DaysLeft  int // until the exam; -1 = the date is not known
}

// GoalSource is provided by identity.
type GoalSource interface {
	Goal(ctx context.Context, userID uuid.UUID) (Goal, error)
}

// StatsSource is provided by insight.
type StatsSource interface {
	Learner(ctx context.Context, userID uuid.UUID) (LearnerStats, error)
	MissedAnswer(ctx context.Context, userID, attemptID uuid.UUID, position int) (questionID int64, selected string, err error)
}
