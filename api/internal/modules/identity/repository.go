package identity

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// User is an account. The password hash never leaves this package as JSON.
type User struct {
	ID           uuid.UUID  `json:"id"`
	Name         string     `json:"name"`
	Email        string     `json:"email"`
	PasswordHash string     `json:"-"`
	TargetBCS    int        `json:"target_bcs"`
	Role         string     `json:"role"`
	Status       string     `json:"status"`
	CreatedAt    time.Time  `json:"created_at"`
	LastLoginAt  *time.Time `json:"last_login_at"`
	ExamDate     *string    `json:"exam_date"`     // 2027-05-08, or null when it is not known
	DailyMinutes int        `json:"daily_minutes"` // time for studying each day
	TargetScore  int        `json:"target_score"`  // marks out of 200
	OnBoard      bool       `json:"on_board"`      // may the leaderboard show this learner?
}

// AdminUser is a user row on the admin screen, with the subscription end date.
type AdminUser struct {
	User
	ProUntil *time.Time `json:"pro_until"`
	Attempts int        `json:"attempts"`
}

const userColumns = `id, name, email, password_hash, target_bcs, role::text, status::text, created_at, last_login_at,
	to_char(exam_date, 'YYYY-MM-DD'), daily_minutes, target_score, on_board`

// scanUser reads the columns above in the same order.
func scanUser(row pgx.Row) (User, error) {
	var u User
	err := row.Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.TargetBCS, &u.Role, &u.Status, &u.CreatedAt, &u.LastLoginAt, &u.ExamDate, &u.DailyMinutes, &u.TargetScore, &u.OnBoard)
	return u, err
}

// insertUser adds an account. The password arrives here only as a hash.
func insertUser(ctx context.Context, q database.Querier, name, email, hash string, target int, role string) (User, error) {
	return scanUser(q.QueryRow(ctx, `INSERT INTO users (name, email, password_hash, target_bcs, role)
		VALUES ($1, $2, $3, $4, $5::user_role) RETURNING `+userColumns, name, email, hash, target, role))
}

// userByEmail finds an account for the login.
func userByEmail(ctx context.Context, q database.Querier, email string) (User, error) {
	return scanUser(q.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE email = $1`, email))
}

// userByID reads one account.
func userByID(ctx context.Context, q database.Querier, id uuid.UUID) (User, error) {
	return scanUser(q.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE id = $1`, id))
}

// updateProfile changes name and target BCS.
func updateProfile(ctx context.Context, q database.Querier, id uuid.UUID, name string, target int) (User, error) {
	return scanUser(q.QueryRow(ctx, `UPDATE users SET name = $2, target_bcs = $3, updated_at = now()
		WHERE id = $1 RETURNING `+userColumns, id, name, target))
}

// updateOnBoard shows or hides a learner on the leaderboard.
func updateOnBoard(ctx context.Context, q database.Querier, id uuid.UUID, show bool) (User, error) {
	return scanUser(q.QueryRow(ctx, `UPDATE users SET on_board = $2, updated_at = now() WHERE id = $1 RETURNING `+userColumns, id, show))
}

// updateGoal changes what the coach plans with. An empty date means "not known yet".
func updateGoal(ctx context.Context, q database.Querier, id uuid.UUID, g GoalInput) (User, error) {
	return scanUser(q.QueryRow(ctx, `UPDATE users SET exam_date = NULLIF($2, '')::date, daily_minutes = $3, target_score = $4, updated_at = now()
		WHERE id = $1 RETURNING `+userColumns, id, g.ExamDate, g.Minutes, g.Score))
}

// readGoal reads the same with the days left in Dhaka time. No date and a date in the past both
// give -1.
func readGoal(ctx context.Context, q database.Querier, id uuid.UUID) (g contracts.Goal, err error) {
	err = q.QueryRow(ctx, `SELECT target_bcs, target_score, daily_minutes,
			CASE WHEN exam_date >= (now() AT TIME ZONE 'Asia/Dhaka')::date THEN exam_date - (now() AT TIME ZONE 'Asia/Dhaka')::date ELSE -1 END
		FROM users WHERE id = $1`, id).Scan(&g.TargetBCS, &g.Score, &g.Minutes, &g.DaysLeft)
	return g, err
}

// restoreUser gives a shared account its original name, role and status back.
func restoreUser(ctx context.Context, q database.Querier, id uuid.UUID, name, role string) error {
	_, err := q.Exec(ctx, `UPDATE users SET name = $2, role = $3::user_role, status = 'active', updated_at = now()
		WHERE id = $1 AND (name, role, status) IS DISTINCT FROM ($2, $3::user_role, 'active'::user_status)`, id, name, role)
	return err
}

// updatePassword stores the hash of a new password.
func updatePassword(ctx context.Context, q database.Querier, id uuid.UUID, hash string) error {
	_, err := q.Exec(ctx, `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, id, hash)
	return err
}

// touchLogin saves the login time and removes this user's expired tokens.
func touchLogin(ctx context.Context, q database.Querier, id uuid.UUID) error {
	if _, err := q.Exec(ctx, `UPDATE users SET last_login_at = now() WHERE id = $1`, id); err != nil {
		return err
	}
	_, err := q.Exec(ctx, `DELETE FROM refresh_tokens WHERE user_id = $1 AND expires_at < now()`, id)
	return err
}

// refreshRow is one stored refresh token.
type refreshRow struct {
	ID        uuid.UUID
	UserID    uuid.UUID
	FamilyID  uuid.UUID
	ExpiresAt time.Time
	UsedAt    *time.Time
	RevokedAt *time.Time
}

// insertRefresh stores the hash of a refresh token, never the token itself.
func insertRefresh(ctx context.Context, q database.Querier, userID, family uuid.UUID, hash []byte, expires time.Time) error {
	_, err := q.Exec(ctx, `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)`,
		userID, family, hash, expires)
	return err
}

// lockRefresh finds a token and locks its row, so two refreshes run one by one.
func lockRefresh(ctx context.Context, q database.Querier, hash []byte) (refreshRow, error) {
	var t refreshRow
	err := q.QueryRow(ctx, `SELECT id, user_id, family_id, expires_at, used_at, revoked_at
		FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`, hash).
		Scan(&t.ID, &t.UserID, &t.FamilyID, &t.ExpiresAt, &t.UsedAt, &t.RevokedAt)
	return t, err
}

// markRefreshUsed notes the first use. A later second use may mean that the token was stolen.
func markRefreshUsed(ctx context.Context, q database.Querier, id uuid.UUID) error {
	_, err := q.Exec(ctx, `UPDATE refresh_tokens SET used_at = COALESCE(used_at, now()) WHERE id = $1`, id)
	return err
}

// revokeFamily ends one login: all tokens that came from it.
func revokeFamily(ctx context.Context, q database.Querier, family uuid.UUID) error {
	_, err := q.Exec(ctx, `UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL`, family)
	return err
}

// revokeAll ends all logins of a user, for example after a new password.
func revokeAll(ctx context.Context, q database.Querier, userID uuid.UUID) error {
	_, err := q.Exec(ctx, `UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, userID)
	return err
}

// listUsers returns one page of users that match a name or email.
func listUsers(ctx context.Context, q database.Querier, search string, p httpx.Page) ([]AdminUser, int, error) {
	var total int
	// strpos avoids LIKE, so % and _ typed by the admin are ordinary characters.
	const filter = ` WHERE $1 = '' OR strpos(lower(u.name), lower($1)) > 0 OR strpos(u.email, lower($1)) > 0`
	if err := q.QueryRow(ctx, `SELECT count(*) FROM users u`+filter, search).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT u.id, u.name, u.email, u.target_bcs, u.role::text, u.status::text, u.created_at, u.last_login_at,
			(SELECT max(s.ends_at) FROM subscriptions s WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.ends_at > now()),
			(SELECT count(*) FROM attempts a WHERE a.user_id = u.id)
		FROM users u`+filter+` ORDER BY u.created_at DESC, u.id LIMIT $2 OFFSET $3`, search, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	users, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (AdminUser, error) {
		var u AdminUser
		err := row.Scan(&u.ID, &u.Name, &u.Email, &u.TargetBCS, &u.Role, &u.Status, &u.CreatedAt, &u.LastLoginAt, &u.ProUntil, &u.Attempts)
		return u, err
	})
	return users, total, err
}

// setAccess changes the role and the status of a user.
func setAccess(ctx context.Context, q database.Querier, id uuid.UUID, role, status string) (User, error) {
	return scanUser(q.QueryRow(ctx, `UPDATE users SET role = $2::user_role, status = $3::user_status, updated_at = now()
		WHERE id = $1 RETURNING `+userColumns, id, role, status))
}
