package exam

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// Config is the rule set of one exam mode.
type Config struct {
	Mode            string `json:"mode"`
	Title           string `json:"title"`
	QuestionCount   int    `json:"question_count"`
	DurationSeconds int    `json:"duration_seconds"`
	MarksCorrect    int    `json:"marks_correct_x100"`
	MarksWrong      int    `json:"marks_wrong_x100"`
	PassPercent     int    `json:"pass_percent"`
	FreeDailyLimit  *int   `json:"free_daily_limit"` // null = unlimited, 0 = Pro only
	ProDailyLimit   *int   `json:"pro_daily_limit"`  // null = unlimited
}

// Attempt is one exam of one learner.
type Attempt struct {
	ID        uuid.UUID
	UserID    uuid.UUID
	Mode      string
	Status    string
	Rules     Rules
	StartedAt time.Time
	ExpiresAt time.Time
	Remaining float64 // seconds left, measured by the database clock
}

// Answer is one question of an attempt with the learner's choice.
type Answer struct {
	Position   int
	QuestionID int64
	Correct    string
	Selected   *string
	Marked     bool
	Guess      bool
	Seq        int64
}

// Change is one edit sent by the exam page.
type Change struct {
	Position int     `json:"position"`
	Selected *string `json:"selected_option"` // null clears the answer
	Marked   bool    `json:"is_marked"`
	Guess    bool    `json:"is_guess"`
	Seq      int64   `json:"client_seq"`
}

// listConfigs reads the rules of all kinds of exam.
func listConfigs(ctx context.Context, q database.Querier) ([]Config, error) {
	rows, err := q.Query(ctx, `SELECT mode::text, title, question_count, duration_seconds, marks_correct_x100, marks_wrong_x100,
		pass_percent, free_daily_limit, pro_daily_limit FROM exam_configs ORDER BY mode`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Config])
}

// updateConfig changes the rules of one kind. Running exams keep their own copy.
func updateConfig(ctx context.Context, q database.Querier, c Config) error {
	_, err := q.Exec(ctx, `UPDATE exam_configs SET title = $2, question_count = $3, duration_seconds = $4, marks_correct_x100 = $5,
		marks_wrong_x100 = $6, pass_percent = $7, free_daily_limit = $8, pro_daily_limit = $9, updated_at = now() WHERE mode = $1::exam_mode`,
		c.Mode, c.Title, c.QuestionCount, c.DurationSeconds, c.MarksCorrect, c.MarksWrong, c.PassPercent, c.FreeDailyLimit, c.ProDailyLimit)
	return err
}

// lockStart lets one learner start one exam of a mode at a time. The lock ends
// with the transaction, so it also works behind a connection pooler.
func lockStart(ctx context.Context, q database.Querier, userID uuid.UUID, mode string) error {
	_, err := q.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, userID.String()+mode)
	return err
}

// clock_timestamp() is the real time now; now() would be the start of the transaction.
const attemptSelect = `SELECT id, user_id, mode::text, status::text, marks_correct_x100, marks_wrong_x100, pass_percent, started_at, expires_at,
	extract(epoch FROM expires_at - clock_timestamp())::float8 FROM attempts `

// scanAttempt turns a row of attemptSelect into an Attempt.
func scanAttempt(row pgx.Row) (Attempt, error) {
	var a Attempt
	err := row.Scan(&a.ID, &a.UserID, &a.Mode, &a.Status, &a.Rules.MarksCorrect, &a.Rules.MarksWrong, &a.Rules.PassPercent,
		&a.StartedAt, &a.ExpiresAt, &a.Remaining)
	return a, err
}

// runningAttempt finds the running exam of this kind and locks it.
func runningAttempt(ctx context.Context, q database.Querier, userID uuid.UUID, mode string) (Attempt, error) {
	return scanAttempt(q.QueryRow(ctx, attemptSelect+`WHERE user_id = $1 AND mode = $2::exam_mode AND status = 'in_progress' FOR UPDATE`, userID, mode))
}

// getAttempt reads one exam. With lock, a second request has to wait until we are done.
func getAttempt(ctx context.Context, q database.Querier, id uuid.UUID, lock bool) (Attempt, error) {
	sql := attemptSelect + `WHERE id = $1`
	if lock {
		sql += ` FOR UPDATE`
	}
	return scanAttempt(q.QueryRow(ctx, sql, id))
}

// runningModes maps each mode with a live exam to its attempt.
func runningModes(ctx context.Context, q database.Querier, userID uuid.UUID) (map[string]uuid.UUID, error) {
	rows, err := q.Query(ctx, `SELECT mode::text, id FROM attempts WHERE user_id = $1 AND status = 'in_progress' AND expires_at > now()`, userID)
	if err != nil {
		return nil, err
	}
	out := map[string]uuid.UUID{}
	var mode string
	var id uuid.UUID
	_, err = pgx.ForEachRow(rows, []any{&mode, &id}, func() error { out[mode] = id; return nil })
	return out, err
}

// startedToday counts exams per mode since midnight in Dhaka.
func startedToday(ctx context.Context, q database.Querier, userID uuid.UUID) (map[string]int, error) {
	rows, err := q.Query(ctx, `SELECT mode::text, count(*) FROM attempts WHERE user_id = $1
		AND started_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka' GROUP BY mode`, userID)
	if err != nil {
		return nil, err
	}
	out := map[string]int{}
	var mode string
	var n int
	_, err = pgx.ForEachRow(rows, []any{&mode, &n}, func() error { out[mode] = n; return nil })
	return out, err
}

// seenCounts says how often the learner met each question in the last 90 days.
func seenCounts(ctx context.Context, q database.Querier, userID uuid.UUID) (map[int64]int, error) {
	rows, err := q.Query(ctx, `SELECT aq.question_id, count(*) FROM attempts a JOIN attempt_questions aq ON aq.attempt_id = a.id
		WHERE a.user_id = $1 AND a.started_at > now() - interval '90 days' GROUP BY aq.question_id`, userID)
	if err != nil {
		return nil, err
	}
	out := map[int64]int{}
	var id int64
	var n int
	_, err = pgx.ForEachRow(rows, []any{&id, &n}, func() error { out[id] = n; return nil })
	return out, err
}

// runningQuestions returns the questions of the exams that still run.
func runningQuestions(ctx context.Context, q database.Querier, userID uuid.UUID) ([]int64, error) {
	rows, err := q.Query(ctx, `SELECT aq.question_id FROM attempts a JOIN attempt_questions aq ON aq.attempt_id = a.id
		WHERE a.user_id = $1 AND a.status = 'in_progress' AND a.expires_at > now()`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}

// everRight returns the questions that a learner has answered right at least once.
func everRight(ctx context.Context, q database.Querier, userID uuid.UUID) (map[int64]bool, error) {
	rows, err := q.Query(ctx, `SELECT DISTINCT aq.question_id FROM attempts a JOIN attempt_questions aq ON aq.attempt_id = a.id
		WHERE a.user_id = $1 AND a.status <> 'in_progress' AND aq.selected_option = aq.correct_option`, userID)
	if err != nil {
		return nil, err
	}
	out := map[int64]bool{}
	var id int64
	_, err = pgx.ForEachRow(rows, []any{&id}, func() error { out[id] = true; return nil })
	return out, err
}

// insertAttempt starts the clock. The database sets start and end, so all copies of the API agree.
func insertAttempt(ctx context.Context, q database.Querier, userID uuid.UUID, c Config, count, seconds int) (Attempt, error) {
	return scanAttempt(q.QueryRow(ctx, `INSERT INTO attempts (user_id, mode, question_count, marks_correct_x100, marks_wrong_x100, pass_percent, started_at, expires_at)
		SELECT $1, $2::exam_mode, $3, $4, $5, $6, t, t + make_interval(secs => $7) FROM (SELECT clock_timestamp() AS t) clock
		RETURNING id, user_id, mode::text, status::text, marks_correct_x100, marks_wrong_x100, pass_percent, started_at, expires_at,
			extract(epoch FROM expires_at - clock_timestamp())::float8`,
		userID, c.Mode, count, c.MarksCorrect, c.MarksWrong, c.PassPercent, seconds))
}

// insertQuestions stores the paper and copies each correct answer. The order of
// ids becomes the order of the exam. It returns how many were stored.
func insertQuestions(ctx context.Context, q database.Querier, attemptID uuid.UUID, ids []int64) (int64, error) {
	tag, err := q.Exec(ctx, `INSERT INTO attempt_questions (attempt_id, position, question_id, correct_option)
		SELECT $1, x.n, q.id, q.correct_option FROM unnest($2::bigint[]) WITH ORDINALITY AS x(id, n) JOIN questions q ON q.id = x.id`, attemptID, ids)
	return tag.RowsAffected(), err
}

// listAnswers reads all questions of an exam with the answer key and the given answers.
func listAnswers(ctx context.Context, q database.Querier, attemptID uuid.UUID) ([]Answer, error) {
	rows, err := q.Query(ctx, `SELECT position, question_id, correct_option, selected_option, is_marked, is_guess, client_seq
		FROM attempt_questions WHERE attempt_id = $1 ORDER BY position`, attemptID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Answer])
}

// saveChanges writes a batch in one statement. A change older than the stored one
// is ignored, so late messages from a weak connection cannot undo newer answers.
func saveChanges(ctx context.Context, q database.Querier, attemptID uuid.UUID, changes []Change) error {
	n := len(changes)
	pos, sel, marked, guess, seq := make([]int32, n), make([]*string, n), make([]bool, n), make([]bool, n), make([]int64, n)
	for i, c := range changes {
		pos[i], sel[i], marked[i], guess[i], seq[i] = int32(c.Position), c.Selected, c.Marked, c.Guess, c.Seq
	}
	_, err := q.Exec(ctx, `UPDATE attempt_questions aq SET selected_option = c.sel, is_marked = c.marked, is_guess = c.guess, client_seq = c.seq
		FROM unnest($2::int[], $3::text[], $4::bool[], $5::bool[], $6::bigint[]) AS c(pos, sel, marked, guess, seq)
		WHERE aq.attempt_id = $1 AND aq.position = c.pos AND aq.client_seq < c.seq`, attemptID, pos, sel, marked, guess, seq)
	return err
}

// finishAttempt stores the result of a finished exam.
func finishAttempt(ctx context.Context, q database.Querier, id uuid.UUID, status string, o Outcome) error {
	// An exam that ran out of time counts as submitted at its end time, not when the
	// server happened to close it.
	_, err := q.Exec(ctx, `UPDATE attempts SET status = $2::attempt_status, submitted_at = LEAST(clock_timestamp(), expires_at),
		correct_count = $3, wrong_count = $4, skipped_count = $5, score_x100 = $6, percentage = $7, passed = $8 WHERE id = $1`,
		id, status, o.Correct, o.Wrong, o.Skipped, o.Score, o.Percentage, o.Passed)
	return err
}

// dueAttempts finds exams whose time and grace period are over.
func dueAttempts(ctx context.Context, q database.Querier, grace time.Duration) ([]uuid.UUID, error) {
	rows, err := q.Query(ctx, `SELECT id FROM attempts WHERE status = 'in_progress' AND expires_at < clock_timestamp() - make_interval(secs => $1)
		ORDER BY expires_at LIMIT 100`, grace.Seconds())
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
}

// nextExpiry returns the seconds until the next running exam ends, or nil if none runs.
func nextExpiry(ctx context.Context, q database.Querier) (*float64, error) {
	var seconds *float64
	err := q.QueryRow(ctx, `SELECT extract(epoch FROM min(expires_at) - clock_timestamp())::float8 FROM attempts WHERE status = 'in_progress'`).Scan(&seconds)
	return seconds, err
}
