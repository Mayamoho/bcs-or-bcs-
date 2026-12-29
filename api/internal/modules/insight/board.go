package insight

import (
	"context"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// boardSize is how many learners the leaderboard shows. Your own row is always added.
const boardSize = 50

// dhaka is the clock of the leaderboard. Bangladesh has no summer time.
var dhaka = time.FixedZone("Asia/Dhaka", 6*60*60)

// player is one learner of a board, as it is kept in the cache.
type player struct {
	ID     uuid.UUID `json:"id"`
	Name   string    `json:"name"` // first name and initial only
	Target int       `json:"target"`
	Points float64   `json:"points"`
	Right  int       `json:"right"`
	Total  int       `json:"total"`
}

// BoardRow is one line of the leaderboard. It never holds an ID or an email address.
type BoardRow struct {
	Rank      int     `json:"rank"`
	Name      string  `json:"name"`
	TargetBCS int     `json:"target_bcs"`
	Points    float64 `json:"points"`
	Right     int     `json:"right"`
	Answered  int     `json:"answered"`
	Me        bool    `json:"is_me"`
}

// Board is the leaderboard of one period.
type Board struct {
	Period   string     `json:"period"`
	From     string     `json:"from"` // first day
	To       string     `json:"to"`   // last day
	Learners int        `json:"learners"`
	Rows     []BoardRow `json:"rows"`
	Me       *BoardRow  `json:"me"`  // null = no points yet, or hidden
	Gap      float64    `json:"gap"` // points to the learner above me
}

// Board returns the leaderboard. target 0 means all learners, otherwise only those who
// prepare for that BCS.
func (s *Service) Board(ctx context.Context, userID uuid.UUID, period string, target int) (Board, error) {
	from, until, err := span(period, time.Now().In(dhaka))
	if err != nil {
		return Board{}, err
	}
	key := "insight:board:" + period + ":" + from.Format(time.DateOnly)
	// All learners look at the same list, so it is counted once a minute and not once per visit.
	players, err := cache.Remember(ctx, s.cache, key, time.Minute, func(ctx context.Context) ([]player, error) {
		return listPlayers(ctx, s.db, from, until)
	})
	if err != nil {
		return Board{}, err
	}
	out := rank(players, userID, target)
	out.Period, out.From, out.To = period, from.Format(time.DateOnly), until.AddDate(0, 0, -1).Format(time.DateOnly)
	return out, nil
}

// span returns the first moment of a period and the first moment after it.
func span(period string, now time.Time) (from, until time.Time, err error) {
	day := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	switch period {
	case "week":
		from = weekStart(day)
		return from, from.AddDate(0, 0, 7), nil
	case "last":
		until = weekStart(day)
		return until.AddDate(0, 0, -7), until, nil
	case "month":
		from = time.Date(day.Year(), day.Month(), 1, 0, 0, 0, 0, day.Location())
		return from, from.AddDate(0, 1, 0), nil
	}
	return from, until, apperr.Validation(map[string]string{"period": "Choose week, last or month."})
}

// rank numbers the players. Equal points share a place, and the next place is left out:
// 1, 2, 2, 4. players is sorted already.
func rank(players []player, me uuid.UUID, target int) Board {
	out := Board{Rows: []BoardRow{}}
	place, points := 0, math.Inf(1) // of the row above
	above := points                 // points of the next better place
	for _, p := range players {
		if target != 0 && p.Target != target {
			continue
		}
		out.Learners++
		if p.Points < points {
			place, above, points = out.Learners, points, p.Points
		}
		row := BoardRow{Rank: place, Name: p.Name, TargetBCS: p.Target, Points: p.Points, Right: p.Right, Answered: p.Total, Me: p.ID == me}
		if out.Learners <= boardSize {
			out.Rows = append(out.Rows, row)
		}
		if row.Me {
			out.Me = &row
			if place > 1 {
				out.Gap = above - p.Points
			}
		}
	}
	return out
}

// listPlayers counts the points of all learners between two moments, the best first. Only the
// latest answer to a question counts, with the marks of its exam. So nobody climbs by repeating
// what is already known, but everybody climbs by correcting a mistake.
func listPlayers(ctx context.Context, q database.Querier, from, until time.Time) ([]player, error) {
	rows, err := q.Query(ctx, `WITH latest AS (
			SELECT DISTINCT ON (a.user_id, aq.question_id) a.user_id, aq.selected_option = aq.correct_option AS ok,
				a.marks_correct_x100 AS plus, a.marks_wrong_x100 AS minus
			FROM attempts a JOIN attempt_questions aq ON aq.attempt_id = a.id
			WHERE a.status <> 'in_progress' AND a.submitted_at >= $1 AND a.submitted_at < $2 AND aq.selected_option IS NOT NULL
			ORDER BY a.user_id, aq.question_id, a.submitted_at DESC)
		SELECT u.id, u.name, u.target_bcs, sum(CASE WHEN ok THEN plus ELSE -minus END) / 100.0::float8 AS points, count(*) FILTER (WHERE ok), count(*)
		FROM latest JOIN users u ON u.id = latest.user_id
		WHERE u.on_board AND u.status = 'active' AND u.role = 'learner'
		GROUP BY u.id HAVING sum(CASE WHEN ok THEN plus ELSE -minus END) > 0
		ORDER BY points DESC, count(*), u.created_at`, from, until)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (p player, err error) {
		err = row.Scan(&p.ID, &p.Name, &p.Target, &p.Points, &p.Right, &p.Total)
		p.Name = contracts.ShortName(p.Name)
		return p, err
	})
}
