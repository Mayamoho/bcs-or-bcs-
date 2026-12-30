package insight

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Summary is the headline of one finished exam.
type Summary struct {
	ID            uuid.UUID `json:"id"`
	UserID        uuid.UUID `json:"-"`
	Mode          string    `json:"mode"`
	Status        string    `json:"status"`
	QuestionCount int       `json:"question_count"`
	Correct       int       `json:"correct"`
	Wrong         int       `json:"wrong"`
	Skipped       int       `json:"skipped"`
	Score         float64   `json:"score"`
	FullMarks     float64   `json:"full_marks"`
	MarksRight    float64   `json:"marks_right"` // for one right answer
	MarksWrong    float64   `json:"marks_wrong"` // lost by one wrong answer
	Percentage    float64   `json:"percentage"`
	PassPercent   int       `json:"pass_percent"`
	Passed        bool      `json:"passed"`
	StartedAt     time.Time `json:"started_at"`
	SubmittedAt   time.Time `json:"submitted_at"`
}

// AdminAttempt adds the learner for the admin screen.
type AdminAttempt struct {
	Summary
	UserName  string `json:"user_name"`
	UserEmail string `json:"user_email"`
}

const summaryColumns = `a.id, a.user_id, a.mode::text, a.status::text, a.question_count, a.correct_count, a.wrong_count, a.skipped_count,
	a.score_x100 / 100.0::float8, (a.question_count * a.marks_correct_x100) / 100.0::float8, a.marks_correct_x100 / 100.0::float8, a.marks_wrong_x100 / 100.0::float8, a.percentage::float8, a.pass_percent, a.passed, a.started_at, a.submitted_at`

// summaryTargets lists the fields in the order of summaryColumns.
func summaryTargets(s *Summary) []any {
	return []any{&s.ID, &s.UserID, &s.Mode, &s.Status, &s.QuestionCount, &s.Correct, &s.Wrong, &s.Skipped,
		&s.Score, &s.FullMarks, &s.MarksRight, &s.MarksWrong, &s.Percentage, &s.PassPercent, &s.Passed, &s.StartedAt, &s.SubmittedAt}
}

// getSummary reads the headline of one finished exam.
func getSummary(ctx context.Context, q database.Querier, id uuid.UUID) (Summary, error) {
	var s Summary
	err := q.QueryRow(ctx, `SELECT `+summaryColumns+` FROM attempts a WHERE a.id = $1 AND a.status <> 'in_progress'`, id).Scan(summaryTargets(&s)...)
	return s, err
}

// expiredAttempts finds exams that ended but were not closed yet. userID may be
// uuid.Nil when only the attempt ID is known.
func expiredAttempts(ctx context.Context, q database.Querier, userID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := q.Query(ctx, `SELECT id FROM attempts WHERE user_id = $1 AND status = 'in_progress' AND expires_at <= clock_timestamp()`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
}

// scored leaves out vault retries. They repeat questions whose answers the learner has
// just read, so their high scores would make the average and the chart look too good.
const scored = ` AND mode <> '` + contracts.ModeVaultRetry + `'`

// averageAndBest returns the two percentages of the progress page.
func averageAndBest(ctx context.Context, q database.Querier, userID uuid.UUID) (average, best float64, err error) {
	err = q.QueryRow(ctx, `SELECT COALESCE(round(avg(percentage), 1), 0)::float8, COALESCE(max(percentage), 0)::float8
		FROM attempts WHERE user_id = $1 AND status <> 'in_progress'`+scored, userID).Scan(&average, &best)
	return average, best, err
}

// listTrend returns the last scores for the chart, newest first.
func listTrend(ctx context.Context, q database.Querier, userID uuid.UUID, limit int) ([]Summary, error) {
	rows, err := q.Query(ctx, `SELECT `+summaryColumns+` FROM attempts a WHERE a.user_id = $1 AND a.status <> 'in_progress'`+scored+`
		ORDER BY a.started_at DESC LIMIT $2`, userID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanSummary)
}

// Filter chooses from the finished exams. Zero values mean "any".
type Filter struct {
	Mode   string
	Passed *bool
}

// listHistory returns the finished exams that fit a filter, vault retries too.
func listHistory(ctx context.Context, q database.Querier, userID uuid.UUID, f Filter, p httpx.Page) ([]Summary, int, error) {
	const from = ` FROM attempts a WHERE a.user_id = $1 AND a.status <> 'in_progress' AND ($2 = '' OR a.mode::text = $2) AND ($3::bool IS NULL OR a.passed = $3)`
	var total int
	if err := q.QueryRow(ctx, `SELECT count(*)`+from, userID, f.Mode, f.Passed).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT `+summaryColumns+from+` ORDER BY a.started_at DESC LIMIT $4 OFFSET $5`, userID, f.Mode, f.Passed, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, scanSummary)
	return list, total, err
}

// scanSummary turns a row of summaryColumns into a Summary.
func scanSummary(row pgx.CollectableRow) (s Summary, err error) {
	err = row.Scan(summaryTargets(&s)...)
	return s, err
}

// adminAttempts reads one page of all finished exams. The search looks at name and email.
func adminAttempts(ctx context.Context, q database.Querier, search string, p httpx.Page) ([]AdminAttempt, int, error) {
	const from = ` FROM attempts a JOIN users u ON u.id = a.user_id WHERE a.status <> 'in_progress'
		AND ($1 = '' OR strpos(lower(u.name), lower($1)) > 0 OR strpos(u.email, lower($1)) > 0)`
	var total int
	if err := q.QueryRow(ctx, `SELECT count(*)`+from, search).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT `+summaryColumns+`, u.name, u.email`+from+` ORDER BY a.started_at DESC, a.id LIMIT $2 OFFSET $3`, search, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (x AdminAttempt, err error) {
		err = row.Scan(append(summaryTargets(&x.Summary), &x.UserName, &x.UserEmail)...)
		return x, err
	})
	return list, total, err
}

// topicTallies counts answers per topic for the given attempts.
func topicTallies(ctx context.Context, q database.Querier, attempts []uuid.UUID) ([]contracts.Tally, error) {
	rows, err := q.Query(ctx, `SELECT s.id, s.name, s.name_bn, t.id, t.name, t.name_bn, s.syllabus_marks, count(*),
			count(*) FILTER (WHERE aq.selected_option = aq.correct_option),
			count(*) FILTER (WHERE aq.selected_option <> aq.correct_option),
			count(*) FILTER (WHERE aq.selected_option IS NULL)
		FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id
		WHERE aq.attempt_id = ANY($1) GROUP BY s.id, t.id ORDER BY s.sort_order, s.id, t.name`, attempts)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (t contracts.Tally, err error) {
		err = row.Scan(&t.SubjectID, &t.Subject, &t.SubjectBn, &t.TopicID, &t.Topic, &t.TopicBn, &t.SyllabusMarks, &t.Total, &t.Correct, &t.Wrong, &t.Skipped)
		return t, err
	})
}

// countGuesses adds up sure answers and guesses. Each attempt uses its own marks.
func countGuesses(ctx context.Context, q database.Querier, attempts []uuid.UUID) (guessCounts, error) {
	var g guessCounts
	err := q.QueryRow(ctx, `WITH x AS (
			SELECT aq.is_guess AS guess, aq.selected_option = aq.correct_option AS ok, a.marks_correct_x100 AS mc, a.marks_wrong_x100 AS mw
			FROM attempt_questions aq JOIN attempts a ON a.id = aq.attempt_id WHERE a.id = ANY($1) AND aq.selected_option IS NOT NULL)
		SELECT count(*) FILTER (WHERE guess), count(*) FILTER (WHERE guess AND ok), count(*) FILTER (WHERE NOT guess), count(*) FILTER (WHERE NOT guess AND ok),
			COALESCE(sum(CASE WHEN ok THEN mc ELSE -mw END) FILTER (WHERE guess), 0),
			COALESCE(sum(CASE WHEN ok THEN mc ELSE -mw END), 0), COALESCE(max(mc), 100), COALESCE(max(mw), 50) FROM x`, attempts).
		Scan(&g.Guesses, &g.GuessCorrect, &g.Sure, &g.SureCorrect, &g.Net, &g.Score, &g.MarksCorrect, &g.MarksWrong)
	return g, err
}

// recentAttempts returns the newest finished exams that started before a moment. Advice uses
// only these, so old mistakes stop counting when a learner improves. Vault retries are left
// out like in the averages, because their questions were chosen for being difficult.
func recentAttempts(ctx context.Context, q database.Querier, userID uuid.UUID, before time.Time, limit int) ([]uuid.UUID, error) {
	rows, err := q.Query(ctx, `SELECT id FROM attempts WHERE user_id = $1 AND status <> 'in_progress' AND started_at < $2`+scored+` ORDER BY started_at DESC LIMIT $3`, userID, before, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
}

// activeDays returns the days with some work in Dhaka time, newest first: a finished exam, ten
// flashcards or a quick game.
func activeDays(ctx context.Context, q database.Querier, userID uuid.UUID) (days []time.Time, today time.Time, err error) {
	if err = q.QueryRow(ctx, `SELECT (now() AT TIME ZONE 'Asia/Dhaka')::date`).Scan(&today); err != nil {
		return nil, today, err
	}
	rows, err := q.Query(ctx, `SELECT (submitted_at AT TIME ZONE 'Asia/Dhaka')::date AS d FROM attempts WHERE user_id = $1 AND status <> 'in_progress'
		UNION SELECT studied_on FROM study_reads WHERE user_id = $1 GROUP BY studied_on HAVING count(*) >= 10
		UNION SELECT day FROM quick_usage WHERE user_id = $1 AND (cards >= 10 OR rounds >= 1)
		ORDER BY d DESC LIMIT 1000`, userID)
	if err != nil {
		return nil, today, err
	}
	days, err = pgx.CollectRows(rows, pgx.RowTo[time.Time])
	return days, today, err
}

// Day is the work of one day in Dhaka time.
type Day struct {
	Date      string `json:"date"` // 2026-12-28
	Exams     int    `json:"exams"`
	Questions int    `json:"questions"` // answered ones
	Minutes   int    `json:"minutes"`
	Reads     int    `json:"reads"`
	Cards     int    `json:"cards"`
	Rounds    int    `json:"rounds"`
}

// calendarDays is how far the activity calendar looks back: twelve weeks.
const calendarDays = 84

// listDays includes untimed study even when there are no scored attempts.
func listDays(ctx context.Context, q database.Querier, userID uuid.UUID) ([]Day, error) {
	rows, err := q.Query(ctx, `WITH exams AS (
		SELECT (submitted_at AT TIME ZONE 'Asia/Dhaka')::date AS day, count(*) AS exams,
			sum(correct_count + wrong_count) AS answered, ceil(sum(extract(epoch FROM submitted_at - started_at)) / 60)::int AS minutes
		FROM attempts WHERE user_id = $1 AND status <> 'in_progress' AND (submitted_at AT TIME ZONE 'Asia/Dhaka')::date > (now() AT TIME ZONE 'Asia/Dhaka')::date - $2::int
		GROUP BY 1
	), reading AS (
		SELECT studied_on AS day, count(*) AS reads FROM study_reads
		WHERE user_id=$1 AND studied_on > (now() AT TIME ZONE 'Asia/Dhaka')::date - $2::int GROUP BY 1
	), quick AS (
		SELECT day, cards, rounds FROM quick_usage
		WHERE user_id=$1 AND day > (now() AT TIME ZONE 'Asia/Dhaka')::date - $2::int AND (cards>0 OR rounds>0)
	)
	SELECT to_char(day, 'YYYY-MM-DD'), coalesce(exams.exams,0), coalesce(answered,0), coalesce(minutes,0), coalesce(reads,0), coalesce(cards,0), coalesce(rounds,0)
	FROM exams FULL JOIN reading USING (day) FULL JOIN quick USING (day) ORDER BY day`, userID, calendarDays)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Day])
}

// Totals are the sums over all finished exams.
type Totals struct {
	Questions int     `json:"questions"`     // answered ones
	Minutes   int     `json:"minutes"`       // time spent in exams
	LostMarks float64 `json:"lost_marks"`    // taken away for wrong answers
	Pace      float64 `json:"pace_seconds"`  // for one question, without vault retries
	Mistakes  int     `json:"wrong_answers"` // number of wrong answers
}

// sumTotals adds up everything a learner did.
func sumTotals(ctx context.Context, q database.Querier, userID uuid.UUID) (t Totals, err error) {
	err = q.QueryRow(ctx, `SELECT COALESCE(sum(correct_count + wrong_count), 0), COALESCE(ceil(sum(extract(epoch FROM submitted_at - started_at)) / 60), 0)::int,
			COALESCE(sum(wrong_count * marks_wrong_x100), 0) / 100.0::float8,
			COALESCE(sum(extract(epoch FROM submitted_at - started_at)) FILTER (WHERE mode <> 'vault_retry') / NULLIF(sum(question_count) FILTER (WHERE mode <> 'vault_retry'), 0), 0)::float8,
			COALESCE(sum(wrong_count), 0)
		FROM attempts WHERE user_id = $1 AND status <> 'in_progress'`, userID).Scan(&t.Questions, &t.Minutes, &t.LostMarks, &t.Pace, &t.Mistakes)
	return t, err
}

// readHabits looks at how the learner worked in the given exams. The active days count every
// exam of the last two weeks, vault retries too.
func readHabits(ctx context.Context, q database.Querier, userID uuid.UUID, attempts []uuid.UUID) (h contracts.Habits, err error) {
	err = q.QueryRow(ctx, `SELECT
			COALESCE(sum(extract(epoch FROM submitted_at - started_at)) / NULLIF(sum(question_count), 0), 0)::float8,
			count(*) FILTER (WHERE status = 'auto_submitted'),
			COALESCE(sum(skipped_count)::float8 / NULLIF(sum(question_count), 0), 0),
			COALESCE(sum(wrong_count * marks_wrong_x100)::float8 / NULLIF(sum(question_count), 0), 0),
			(SELECT count(*) FROM (SELECT 1 FROM attempt_questions WHERE attempt_id = ANY($2) AND selected_option IS DISTINCT FROM correct_option
				GROUP BY question_id HAVING count(*) >= 2) missed),
			(SELECT count(DISTINCT (submitted_at AT TIME ZONE 'Asia/Dhaka')::date) FROM attempts WHERE user_id = $1 AND status <> 'in_progress'
				AND (submitted_at AT TIME ZONE 'Asia/Dhaka')::date > (now() AT TIME ZONE 'Asia/Dhaka')::date - 14)
		FROM attempts WHERE id = ANY($2)`, userID, attempts).Scan(&h.Pace, &h.TimeOuts, &h.SkipShare, &h.MinusMarks, &h.Repeated, &h.ActiveDays)
	return h, err
}

// answerRow is one answered question of a finished exam.
type answerRow struct {
	Position   int
	QuestionID int64
	Correct    string
	Selected   *string
	Marked     bool
	Guess      bool
}

// listAnswers reads the answer sheet of a finished exam.
func listAnswers(ctx context.Context, q database.Querier, attemptID uuid.UUID) ([]answerRow, error) {
	rows, err := q.Query(ctx, `SELECT position, question_id, correct_option, selected_option, is_marked, is_guess
		FROM attempt_questions WHERE attempt_id = $1 ORDER BY position`, attemptID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[answerRow])
}

// missedAnswer finds a wrong or skipped question in the learner's own finished exam.
func missedAnswer(ctx context.Context, q database.Querier, userID, attemptID uuid.UUID, position int) (id int64, selected, correct string, err error) {
	err = q.QueryRow(ctx, `SELECT aq.question_id, COALESCE(aq.selected_option, '-'), aq.correct_option FROM attempt_questions aq
		JOIN attempts a ON a.id = aq.attempt_id WHERE a.id = $1 AND a.user_id = $2 AND a.status <> 'in_progress' AND aq.position = $3`,
		attemptID, userID, position).Scan(&id, &selected, &correct)
	return id, selected, correct, err
}
