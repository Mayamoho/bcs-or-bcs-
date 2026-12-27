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
)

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
}

// Question is a full question including its answer. Never send it to a learner
// while an exam is running.
type Question struct {
	ID            int64
	SubjectID     int
	SubjectName   string
	SubjectNameBn string
	Topic         string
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

// VaultSource is provided by vault.
type VaultSource interface {
	DueQuestions(ctx context.Context, userID uuid.UUID, limit int) ([]int64, error)
}

// AttemptCloser is provided by exam. It ends an attempt whose time is over.
type AttemptCloser interface {
	CloseExpired(ctx context.Context, attemptID uuid.UUID) error
}

// Tally counts answers for one subject or topic.
type Tally struct {
	SubjectID     int     `json:"subject_id"`
	Subject       string  `json:"subject"`
	SubjectBn     string  `json:"subject_bn"`
	Topic         string  `json:"topic,omitempty"`
	SyllabusMarks int     `json:"syllabus_marks,omitempty"`
	Total         int     `json:"total"`
	Correct       int     `json:"correct"`
	Wrong         int     `json:"wrong"`
	Skipped       int     `json:"skipped"`
	Accuracy      float64 `json:"accuracy"`                 // correct / total, 0 to 1
	MarksAtStake  float64 `json:"marks_at_stake,omitempty"` // syllabus marks x (1 - accuracy)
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

// LearnerStats is the anonymous summary the AI coach works with.
type LearnerStats struct {
	Attempts int
	Answered int
	Total    int
	Subjects []Tally
	Topics   []Tally
	Guess    GuessReport
}

// StatsSource is provided by insight.
type StatsSource interface {
	Learner(ctx context.Context, userID uuid.UUID) (LearnerStats, error)
	MissedAnswer(ctx context.Context, userID, attemptID uuid.UUID, position int) (questionID int64, selected string, err error)
}
