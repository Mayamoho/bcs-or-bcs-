package quick

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// today is the current day in Dhaka. Cards and limits change at midnight there.
const today = `(now() AT TIME ZONE 'Asia/Dhaka')::date`

// state is what we remember about a card. Box 0 means that the learner never saw it.
type state struct {
	Box   int
	Due   bool // comes back today or should have come back earlier
	Order int  // days since it was due, negative first
}

// listCards reads all cards of a learner.
func listCards(ctx context.Context, q database.Querier, userID uuid.UUID) (map[int64]state, error) {
	rows, err := q.Query(ctx, `SELECT f.question_id, f.box, f.due_on <= `+today+`, f.due_on - `+today+`
		FROM flashcards f JOIN questions q ON q.id = f.question_id WHERE f.user_id = $1 AND q.deleted_at IS NULL`, userID)
	if err != nil {
		return nil, err
	}
	out := map[int64]state{}
	var id int64
	var c state
	_, err = pgx.ForEachRow(rows, []any{&id, &c.Box, &c.Due, &c.Order}, func() error { out[id] = c; return nil })
	return out, err
}

// saveReview stores the answer to a card and returns its new box. A second look on the same
// day does not move a card up, because it was read a moment ago.
func saveReview(ctx context.Context, q database.Querier, userID uuid.UUID, questionID int64, known bool) (box int, err error) {
	err = q.QueryRow(ctx, `INSERT INTO flashcards AS f (user_id, question_id, box, due_on)
			VALUES ($1, $2, CASE WHEN $3 THEN 2 ELSE 1 END, `+today+` + ($4::int[])[CASE WHEN $3 THEN 2 ELSE 1 END])
		ON CONFLICT (user_id, question_id) DO UPDATE SET (box, due_on) = (
				SELECT n.box, `+today+` + ($4::int[])[n.box] FROM (SELECT CASE
					WHEN NOT $3 THEN 1
					WHEN (f.last_seen_at AT TIME ZONE 'Asia/Dhaka')::date = `+today+` THEN f.box
					ELSE LEAST(f.box + 1, 5) END AS box) n),
			reviews = f.reviews + 1, last_seen_at = now()
		RETURNING f.box`, userID, questionID, known, wait[:]).Scan(&box)
	return box, err
}

// usage is the quick practice of one day.
type usage struct{ Cards, Rounds int }

// usageToday reads how much was done today.
func usageToday(ctx context.Context, q database.Querier, userID uuid.UUID) (u usage, err error) {
	err = q.QueryRow(ctx, `SELECT cards, rounds FROM quick_usage WHERE user_id = $1 AND day = `+today, userID).Scan(&u.Cards, &u.Rounds)
	if database.IsNoRows(err) {
		return u, nil
	}
	return u, err
}

// countCard adds one card to today's number. One statement checks and counts, so many requests
// at the same moment cannot pass the limit. It returns false when the limit is reached.
func countCard(ctx context.Context, q database.Querier, userID uuid.UUID, limit int, unlimited bool) (bool, error) {
	if limit <= 0 && !unlimited {
		return false, nil
	}
	tag, err := q.Exec(ctx, `INSERT INTO quick_usage AS u (user_id, day, cards) VALUES ($1, `+today+`, 1)
		ON CONFLICT (user_id, day) DO UPDATE SET cards = u.cards + 1 WHERE $3 OR u.cards < $2`, userID, limit, unlimited)
	return tag.RowsAffected() == 1, err
}

// countRound does the same for a quick game.
func countRound(ctx context.Context, q database.Querier, userID uuid.UUID, limit int, unlimited bool) (bool, error) {
	if limit <= 0 && !unlimited {
		return false, nil
	}
	tag, err := q.Exec(ctx, `INSERT INTO quick_usage AS u (user_id, day, rounds) VALUES ($1, `+today+`, 1)
		ON CONFLICT (user_id, day) DO UPDATE SET rounds = u.rounds + 1 WHERE $3 OR u.rounds < $2`, userID, limit, unlimited)
	return tag.RowsAffected() == 1, err
}
