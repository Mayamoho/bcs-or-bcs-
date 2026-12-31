package insight

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// recentLimit is how many of the newest exams the advice is based on.
const recentLimit = 20

// Service answers questions about finished exams.
type Service struct {
	db     *pgxpool.Pool
	bank   contracts.QuestionBank
	plan   contracts.Entitlements
	closer contracts.AttemptCloser
	cache  cache.Store
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, bank contracts.QuestionBank, plan contracts.Entitlements, closer contracts.AttemptCloser, c cache.Store) *Service {
	return &Service{db: db, bank: bank, plan: plan, closer: closer, cache: c}
}

// closeExpired ends exams whose time is over, so they appear with a result.
func (s *Service) closeExpired(ctx context.Context, userID uuid.UUID) error {
	ids, err := expiredAttempts(ctx, s.db, userID)
	if err != nil {
		return err
	}
	for _, id := range ids {
		if err := s.closer.CloseExpired(ctx, id); err != nil {
			return err
		}
	}
	return nil
}

// History lists finished exams.
func (s *Service) History(ctx context.Context, userID uuid.UUID, f Filter, p httpx.Page) (httpx.List[Summary], error) {
	if f.Mode != "" && !slices.Contains(contracts.Modes, f.Mode) {
		return httpx.List[Summary]{}, apperr.Validation(map[string]string{"mode": "Choose one of the exam types."})
	}
	if err := s.closeExpired(ctx, userID); err != nil {
		return httpx.List[Summary]{}, err
	}
	list, total, err := listHistory(ctx, s.db, userID, f, p)
	return httpx.NewList(list, total, p), err
}

// ReviewItem shows one question with its answer after the exam.
type ReviewItem struct {
	Position    int                `json:"position"`
	QuestionID  int64              `json:"question_id"`
	Subject     string             `json:"subject"`
	SubjectBn   string             `json:"subject_bn"`
	SubjectID   int                `json:"subject_id"`
	Topic       string             `json:"topic"`
	TopicBn     string             `json:"topic_bn"`
	TopicID     int                `json:"topic_id"`
	Body        string             `json:"body"`
	Options     map[string]string  `json:"options"`
	Selected    *string            `json:"selected_option"`
	Correct     string             `json:"correct_option"`
	Marked      bool               `json:"is_marked"`
	Guess       bool               `json:"is_guess"`
	Explanation string             `json:"explanation"`
	Source      string             `json:"source"`
	Sources     []contracts.Source `json:"sources,omitempty"`
	BCS         int                `json:"bcs_no"` // the past exam that asked this fact, or 0
}

// Result is the page after an exam. Topics and Guess are null on the Free plan.
type Result struct {
	Summary  Summary                `json:"summary"`
	IsPro    bool                   `json:"is_pro"`
	Subjects []contracts.Tally      `json:"subjects"`
	Topics   []contracts.Tally      `json:"topics"`
	Guess    *contracts.GuessReport `json:"guess"`
	Review   []ReviewItem           `json:"review"`
}

// Result returns the full result of a learner's own exam.
func (s *Service) Result(ctx context.Context, userID, id uuid.UUID) (Result, error) {
	if err := s.closeExpired(ctx, userID); err != nil {
		return Result{}, err
	}
	sum, err := getSummary(ctx, s.db, id)
	if database.IsNoRows(err) || (err == nil && sum.UserID != userID) {
		return Result{}, apperr.NotFound("This result")
	}
	if err != nil {
		return Result{}, err
	}
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return Result{}, err
	}
	return s.build(ctx, sum, pro)
}

// AdminResult returns any result for admins, with all parts.
func (s *Service) AdminResult(ctx context.Context, id uuid.UUID) (Result, error) {
	sum, err := getSummary(ctx, s.db, id)
	if database.IsNoRows(err) {
		return Result{}, apperr.NotFound("This result")
	}
	if err != nil {
		return Result{}, err
	}
	return s.build(ctx, sum, true)
}

// build collects all parts of a result.
func (s *Service) build(ctx context.Context, sum Summary, pro bool) (Result, error) {
	out := Result{Summary: sum, IsPro: pro}
	only := []uuid.UUID{sum.ID}
	tallies, err := topicTallies(ctx, s.db, only)
	if err != nil {
		return out, err
	}
	subjects, topics := RollUp(tallies)
	out.Subjects = subjects
	if pro { // the server decides what a plan includes, not the screen
		earlier, err := s.tallies(ctx, sum.UserID, sum.StartedAt)
		if err != nil {
			return out, err
		}
		earlierSubjects, earlierTopics := RollUp(earlier)
		compare(subjects, earlierSubjects)
		compare(topics, earlierTopics)
		out.Topics = topics
		g, err := countGuesses(ctx, s.db, only)
		if err != nil {
			return out, err
		}
		report := g.report()
		out.Guess = &report
	}
	answers, err := listAnswers(ctx, s.db, sum.ID)
	if err != nil {
		return out, err
	}
	ids := make([]int64, len(answers))
	for i, a := range answers {
		ids[i] = a.QuestionID
	}
	questions, err := s.bank.LoadAll(ctx, ids)
	if err != nil {
		return out, err
	}
	for _, a := range answers {
		q := questions[a.QuestionID]
		out.Review = append(out.Review, ReviewItem{Position: a.Position, QuestionID: q.ID, Subject: q.SubjectName, SubjectBn: q.SubjectNameBn, SubjectID: q.SubjectID,
			Topic: q.Topic, TopicBn: q.TopicBn, TopicID: q.TopicID,
			Body: q.Body, Options: map[string]string{"A": q.OptionA, "B": q.OptionB, "C": q.OptionC, "D": q.OptionD},
			Selected: a.Selected, Correct: a.Correct, Marked: a.Marked, Guess: a.Guess, Explanation: q.Explanation, Source: q.Source, Sources: q.Sources, BCS: q.BCS})
	}
	return out, nil
}

// Overview is the progress page. The Pro parts are null on the Free plan.
type Overview struct {
	IsPro    bool                   `json:"is_pro"`
	Exams    int                    `json:"exams"`
	Average  float64                `json:"average_percent"`
	Best     float64                `json:"best_percent"`
	Streak   int                    `json:"streak_days"`
	Recent   []Summary              `json:"recent"` // newest first
	Trend    []Summary              `json:"trend"`  // the same for the chart, without vault retries
	Subjects []contracts.Tally      `json:"subjects"`
	Topics   []contracts.Tally      `json:"topics"`
	Guess    *contracts.GuessReport `json:"guess"`
	Totals   Totals                 `json:"totals"`
	Days     []Day                  `json:"days"`       // the last twelve weeks
	Real     *Projection            `json:"projection"` // the real exam, only for Pro
	Habits   *contracts.Habits      `json:"habits"`     // how the learner works in exams, only for Pro
}

// Overview returns progress over time.
func (s *Service) Overview(ctx context.Context, userID uuid.UUID) (Overview, error) {
	if err := s.closeExpired(ctx, userID); err != nil {
		return Overview{}, err
	}
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return Overview{}, err
	}
	out := Overview{IsPro: pro}
	size := 3 // Free learners see their last three exams
	if pro {
		size = recentLimit
	}
	recent, total, err := listHistory(ctx, s.db, userID, Filter{}, httpx.Page{Number: 1, Size: size})
	if err != nil {
		return out, err
	}
	out.Exams, out.Recent = total, httpx.NewList(recent, total, httpx.Page{}).Items
	if out.Average, out.Best, err = averageAndBest(ctx, s.db, userID); err != nil {
		return out, err
	}
	days, today, err := activeDays(ctx, s.db, userID)
	if err != nil {
		return out, err
	}
	out.Streak = Streak(days, today)
	if out.Totals, err = sumTotals(ctx, s.db, userID); err != nil {
		return out, err
	}
	if out.Days, err = listDays(ctx, s.db, userID); err != nil {
		return out, err
	}
	if pro {
		stats, err := s.Learner(ctx, userID)
		if err != nil {
			return out, err
		}
		out.Subjects, out.Topics, out.Guess = stats.Subjects, stats.Topics, &stats.Guess
		out.Habits = &stats.Habits
		real := Project(stats.Subjects)
		out.Real = &real
		if out.Trend, err = listTrend(ctx, s.db, userID, recentLimit); err != nil {
			return out, err
		}
	}
	return out, nil
}

// tallies counts the answers of the recent exams before a moment.
func (s *Service) tallies(ctx context.Context, userID uuid.UUID, before time.Time) ([]contracts.Tally, error) {
	ids, err := recentAttempts(ctx, s.db, userID, before, recentLimit)
	if err != nil {
		return nil, err
	}
	return topicTallies(ctx, s.db, ids)
}

// newest is how many exams count as "now" when the progress page compares with earlier ones.
const newest = 3

// Learner returns anonymous numbers for the AI coach. It implements contracts.StatsSource.
func (s *Service) Learner(ctx context.Context, userID uuid.UUID) (contracts.LearnerStats, error) {
	var out contracts.LearnerStats
	ids, err := recentAttempts(ctx, s.db, userID, time.Now().Add(time.Minute), recentLimit)
	if err != nil {
		return out, err
	}
	tallies, err := topicTallies(ctx, s.db, ids)
	if err != nil {
		return out, err
	}
	g, err := countGuesses(ctx, s.db, ids)
	if err != nil {
		return out, err
	}
	if out.Habits, err = readHabits(ctx, s.db, userID, ids); err != nil {
		return out, err
	}
	out.Attempts, out.Guess = len(ids), g.report()
	out.Subjects, out.Topics = RollUp(tallies)
	if len(ids) > newest { // compare with the exams before the newest three
		earlier, err := topicTallies(ctx, s.db, ids[newest:])
		if err != nil {
			return out, err
		}
		subjects, topics := RollUp(earlier)
		compare(out.Subjects, subjects)
		compare(out.Topics, topics)
	}
	for _, t := range out.Subjects {
		out.Total += t.Total
		out.Answered += t.Correct + t.Wrong
	}
	out.Expected = Project(out.Subjects).Score
	return out, nil
}

// MissedAnswer checks that a learner may ask for an explanation. "-" means skipped.
func (s *Service) MissedAnswer(ctx context.Context, userID, attemptID uuid.UUID, position int) (int64, string, error) {
	id, selected, correct, err := missedAnswer(ctx, s.db, userID, attemptID, position)
	if database.IsNoRows(err) {
		return 0, "", apperr.NotFound("This question")
	}
	if err == nil && selected == correct {
		return 0, "", apperr.Conflict("ALREADY_CORRECT", "You answered this question correctly.")
	}
	return id, selected, err
}

// AdminAttempts lists all finished exams.
func (s *Service) AdminAttempts(ctx context.Context, search string, p httpx.Page) (httpx.List[AdminAttempt], error) {
	list, total, err := adminAttempts(ctx, s.db, strings.TrimSpace(search), p)
	return httpx.NewList(list, total, p), err
}

// Read is separate from scored attempts and cannot change ranks, marks or mastery.
func (s *Service) Read(ctx context.Context, userID uuid.UUID, id int64) error {
	_, err := s.db.Exec(ctx, `INSERT INTO study_reads (user_id, studied_on, question_id)
		SELECT $1, (now() AT TIME ZONE 'Asia/Dhaka')::date, id FROM questions WHERE id=$2 AND deleted_at IS NULL
		ON CONFLICT DO NOTHING`, userID, id)
	return err
}
