package challenge

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// Challenge is an invitation to answer the same questions.
type Challenge struct {
	ID               uuid.UUID
	Code             string
	CreatedBy        uuid.UUID
	Creator          string // full name; it never leaves the server
	Subject          string // empty = all subjects
	SubjectBn        string
	Topics, TopicsBn string
	QuestionIDs      []int64
	Players          int
	ClosesAt         time.Time
	Open             bool
}

const challengeColumns = `c.id, c.code, c.created_by, u.name, COALESCE(s.name, ''), COALESCE(s.name_bn, ''), c.question_ids,
	COALESCE((SELECT string_agg(t.name, ', ' ORDER BY t.id) FROM topics t WHERE t.id = ANY(c.topic_ids)), ''),
	COALESCE((SELECT string_agg(COALESCE(NULLIF(t.name_bn,''),t.name), ', ' ORDER BY t.id) FROM topics t WHERE t.id = ANY(c.topic_ids)), ''),
	(SELECT count(*) FROM challenge_players p WHERE p.challenge_id = c.id), c.closes_at, c.closes_at > now()`

const challengeFrom = ` FROM challenges c JOIN users u ON u.id = c.created_by LEFT JOIN subjects s ON s.id = c.subject_id `

// targets lists where a row of challengeColumns goes.
func (c *Challenge) targets() []any {
	return []any{&c.ID, &c.Code, &c.CreatedBy, &c.Creator, &c.Subject, &c.SubjectBn, &c.QuestionIDs, &c.Topics, &c.TopicsBn, &c.Players, &c.ClosesAt, &c.Open}
}

// createdToday counts the challenges a learner made since midnight in Dhaka.
func createdToday(ctx context.Context, q database.Querier, userID uuid.UUID) (n int, err error) {
	err = q.QueryRow(ctx, `SELECT count(*) FROM challenges WHERE created_by = $1
		AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka'`, userID).Scan(&n)
	return n, err
}

// insertChallenge stores a new challenge.
func insertChallenge(ctx context.Context, q database.Querier, code string, userID uuid.UUID, subjectID int, ids []int64, topics []int, open time.Duration) error {
	_, err := q.Exec(ctx, `INSERT INTO challenges (code, created_by, subject_id, question_ids, closes_at, topic_ids)
		VALUES ($1, $2, NULLIF($3, 0), $4, now() + make_interval(secs => $5), $6)`, code, userID, subjectID, ids, open.Seconds(), topics)
	return err
}

// getChallenge finds a challenge by its code.
func getChallenge(ctx context.Context, q database.Querier, code string) (c Challenge, err error) {
	err = q.QueryRow(ctx, `SELECT `+challengeColumns+challengeFrom+`WHERE c.code = $1`, code).Scan(c.targets()...)
	return c, err
}

// attemptOf returns the exam a learner took in a challenge.
func attemptOf(ctx context.Context, q database.Querier, challengeID, userID uuid.UUID) (id uuid.UUID, err error) {
	err = q.QueryRow(ctx, `SELECT attempt_id FROM challenge_players WHERE challenge_id = $1 AND user_id = $2`, challengeID, userID).Scan(&id)
	return id, err
}

// insertPlayer connects a learner's exam with the challenge.
func insertPlayer(ctx context.Context, q database.Querier, challengeID, userID, attemptID uuid.UUID) error {
	_, err := q.Exec(ctx, `INSERT INTO challenge_players (challenge_id, user_id, attempt_id) VALUES ($1, $2, $3)`, challengeID, userID, attemptID)
	return err
}

// player is one learner in a challenge with the result.
type player struct {
	UserID    uuid.UUID
	Name      string
	AttemptID uuid.UUID
	Joined    time.Time
	Finished  bool
	Points    float64
	Correct   int
	Seconds   int // from the first to the last moment of the exam
}

// listPlayers reads everybody who has started.
func listPlayers(ctx context.Context, q database.Querier, challengeID uuid.UUID) ([]player, error) {
	rows, err := q.Query(ctx, `SELECT p.user_id, u.name, p.attempt_id, p.joined_at, a.status <> 'in_progress', COALESCE(a.score_x100, 0) / 100.0::float8,
			COALESCE(a.correct_count, 0), COALESCE(extract(epoch FROM a.submitted_at - a.started_at), 0)::int
		FROM challenge_players p JOIN users u ON u.id = p.user_id JOIN attempts a ON a.id = p.attempt_id
		WHERE p.challenge_id = $1 ORDER BY p.joined_at LIMIT 200`, challengeID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[player])
}

// listed is a challenge with the part of one learner in it.
type listed struct {
	Challenge
	Finished  bool
	AttemptID *uuid.UUID
}

// listChallenges reads the challenges that a learner made or played, the newest first.
func listChallenges(ctx context.Context, q database.Querier, userID uuid.UUID, limit int) ([]listed, error) {
	rows, err := q.Query(ctx, `SELECT `+challengeColumns+`, COALESCE(a.status <> 'in_progress', false), me.attempt_id`+challengeFrom+`
		LEFT JOIN challenge_players me ON me.challenge_id = c.id AND me.user_id = $1 LEFT JOIN attempts a ON a.id = me.attempt_id
		WHERE c.created_by = $1 OR me.user_id IS NOT NULL ORDER BY GREATEST(c.created_at, COALESCE(me.joined_at, c.created_at)) DESC LIMIT $2`, userID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (x listed, err error) {
		err = row.Scan(append(x.targets(), &x.Finished, &x.AttemptID)...)
		return x, err
	})
}
