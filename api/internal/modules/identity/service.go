package identity

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"net/mail"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// refreshGrace accepts a token again for a moment after its first use. Two tabs
// may refresh at the same time, and that is not theft.
const refreshGrace = 20 * time.Second

// errBadLogin is the same for a wrong email and a wrong password, so nobody can
// find out which emails have an account.
var errBadLogin = apperr.Unauthorized("The email or password is not correct.")

// Service holds the account rules.
type Service struct {
	db         *pgxpool.Pool
	tokens     *session.Manager
	limits     httpx.Counter
	recorder   contracts.Recorder
	refreshTTL time.Duration
	decoyHash  string // compared when an email is unknown, to keep the timing equal
}

// NewService creates the service.
func NewService(ctx context.Context, db *pgxpool.Pool, tokens *session.Manager, limits httpx.Counter, rec contracts.Recorder, refreshTTL time.Duration) (*Service, error) {
	decoy, err := HashPassword(ctx, uuid.NewString())
	if err != nil {
		return nil, err
	}
	return &Service{db: db, tokens: tokens, limits: limits, recorder: rec, refreshTTL: refreshTTL, decoyHash: decoy}, nil
}

// Tokens is the pair of secrets stored in cookies.
type Tokens struct {
	Access  string
	Refresh string
}

// RegisterInput is the registration form.
type RegisterInput struct {
	Name      string `json:"name"`
	Email     string `json:"email"`
	Password  string `json:"password"`
	TargetBCS int    `json:"target_bcs"`
}

// Register creates a learner account and logs it in.
func (s *Service) Register(ctx context.Context, in RegisterInput) (User, Tokens, error) {
	// Ten new accounts per hour from one address is enough for a family or a lab.
	if err := httpx.Allow(ctx, s.limits, "register:"+httpx.ClientIP(ctx), 10, time.Hour); err != nil {
		return User{}, Tokens{}, err
	}
	in.Name, in.Email = strings.TrimSpace(in.Name), normalizeEmail(in.Email)
	if in.TargetBCS == 0 {
		in.TargetBCS = 52 // the next regular BCS at launch
	}
	fields := map[string]string{} // collect every problem, not only the first
	checkName(fields, in.Name)
	checkEmail(fields, in.Email)
	checkPassword(fields, "password", in.Password)
	checkTarget(fields, in.TargetBCS)
	if len(fields) > 0 {
		return User{}, Tokens{}, apperr.Validation(fields)
	}
	hash, err := HashPassword(ctx, in.Password)
	if err != nil {
		return User{}, Tokens{}, err
	}
	// The role is fixed here, so a visitor can never register as an admin.
	user, err := insertUser(ctx, s.db, in.Name, in.Email, hash, in.TargetBCS, session.RoleLearner)
	if database.IsUnique(err) {
		return User{}, Tokens{}, apperr.Conflict("EMAIL_TAKEN", "An account with this email already exists. Try logging in.")
	}
	if err != nil {
		return User{}, Tokens{}, err
	}
	s.recorder.Event(ctx, user.ID, "signed_up", "")
	tokens, err := s.issue(ctx, s.db, user, uuid.New())
	return user, tokens, err
}

// Login checks the password and starts a session.
func (s *Service) Login(ctx context.Context, email, password string) (User, Tokens, error) {
	email = normalizeEmail(email)
	// Two limits: few tries per account, and more per address, because many
	// learners share one mobile network address.
	if err := httpx.Allow(ctx, s.limits, "login:"+email, 10, 15*time.Minute); err != nil {
		return User{}, Tokens{}, err
	}
	if err := httpx.Allow(ctx, s.limits, "login-ip:"+httpx.ClientIP(ctx), 100, 15*time.Minute); err != nil {
		return User{}, Tokens{}, err
	}
	user, err := userByEmail(ctx, s.db, email)
	unknown := database.IsNoRows(err)
	if err != nil && !unknown {
		return User{}, Tokens{}, err
	}
	stored := user.PasswordHash
	if unknown {
		stored = s.decoyHash // do the same work, so the response time gives nothing away
	}
	ok, err := CheckPassword(ctx, password, stored)
	if err != nil {
		return User{}, Tokens{}, err
	}
	if !ok || unknown {
		return User{}, Tokens{}, errBadLogin
	}
	if user.Status != "active" {
		return User{}, Tokens{}, apperr.Forbidden("This account is suspended. Please contact support.")
	}
	httpx.Forget(ctx, s.limits, "login:"+email) // only wrong passwords should count
	if err := touchLogin(ctx, s.db, user.ID); err != nil {
		return User{}, Tokens{}, err
	}
	tokens, err := s.issue(ctx, s.db, user, uuid.New()) // a login starts a new token family
	return user, tokens, err
}

// Refresh exchanges a refresh token for a new pair.
func (s *Service) Refresh(ctx context.Context, raw string) (Tokens, error) {
	expired := apperr.Unauthorized("Your session has expired. Please log in again.")
	var out Tokens
	var stolen bool
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		t, err := lockRefresh(ctx, tx, hashToken(raw))
		if database.IsNoRows(err) {
			return expired
		}
		if err != nil {
			return err
		}
		if t.RevokedAt != nil || time.Now().After(t.ExpiresAt) {
			return expired
		}
		// A token used some time ago means two parties hold it. End that login.
		if t.UsedAt != nil && time.Since(*t.UsedAt) > refreshGrace {
			stolen = true
			return revokeFamily(ctx, tx, t.FamilyID) // return nil so the revocation is saved
		}
		user, err := userByID(ctx, tx, t.UserID)
		if err != nil {
			return err
		}
		if user.Status != "active" {
			return expired
		}
		if err := markRefreshUsed(ctx, tx, t.ID); err != nil {
			return err
		}
		out, err = s.issue(ctx, tx, user, t.FamilyID) // same family, new token
		return err
	})
	if err == nil && stolen {
		return Tokens{}, expired
	}
	return out, err
}

// Logout ends the login that the refresh token belongs to.
func (s *Service) Logout(ctx context.Context, raw string) error {
	return database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		t, err := lockRefresh(ctx, tx, hashToken(raw))
		if database.IsNoRows(err) {
			return nil // already gone, which is what the user wants
		}
		if err != nil {
			return err
		}
		return revokeFamily(ctx, tx, t.FamilyID)
	})
}

// Me returns the current account.
func (s *Service) Me(ctx context.Context, id uuid.UUID) (User, error) {
	user, err := userByID(ctx, s.db, id)
	if database.IsNoRows(err) {
		return user, apperr.Unauthorized("Please log in.")
	}
	return user, err
}

// UpdateProfile changes the name and the target batch.
func (s *Service) UpdateProfile(ctx context.Context, id uuid.UUID, name string, target int) (User, error) {
	name = strings.TrimSpace(name)
	fields := map[string]string{}
	checkName(fields, name)
	checkTarget(fields, target)
	if len(fields) > 0 {
		return User{}, apperr.Validation(fields)
	}
	return updateProfile(ctx, s.db, id, name, target)
}

// ShowOnBoard lets a learner join or leave the leaderboard.
func (s *Service) ShowOnBoard(ctx context.Context, id uuid.UUID, show bool) (User, error) {
	return updateOnBoard(ctx, s.db, id, show)
}

// GoalInput is what a learner wants to reach.
type GoalInput struct {
	ExamDate string `json:"exam_date"` // 2027-05-08, or empty
	Minutes  int    `json:"daily_minutes"`
	Score    int    `json:"target_score"`
}

// SetGoal stores the target score, the time for each day and the date of the exam.
func (s *Service) SetGoal(ctx context.Context, id uuid.UUID, in GoalInput) (User, error) {
	fields := map[string]string{}
	if in.Score < 40 || in.Score > 200 {
		fields["target_score"] = "Choose 40 to 200 marks."
	}
	if in.Minutes < 15 || in.Minutes > 600 {
		fields["daily_minutes"] = "Choose 15 to 600 minutes."
	}
	if in.ExamDate != "" {
		day, err := time.Parse(time.DateOnly, in.ExamDate)
		if err != nil || day.Before(time.Now().AddDate(0, 0, -2)) || day.After(time.Now().AddDate(5, 0, 0)) {
			fields["exam_date"] = "Choose a day in the next five years, or leave it empty."
		}
	}
	if len(fields) > 0 {
		return User{}, apperr.Validation(fields)
	}
	return updateGoal(ctx, s.db, id, in)
}

// Goal returns what the coach plans with. It implements contracts.GoalSource.
func (s *Service) Goal(ctx context.Context, id uuid.UUID) (contracts.Goal, error) {
	return readGoal(ctx, s.db, id)
}

// ChangePassword checks the old password, saves the new one and ends all other logins.
func (s *Service) ChangePassword(ctx context.Context, id uuid.UUID, current, next string) (Tokens, error) {
	if err := httpx.Allow(ctx, s.limits, "password:"+id.String(), 10, 15*time.Minute); err != nil {
		return Tokens{}, err
	}
	fields := map[string]string{}
	checkPassword(fields, "new_password", next)
	if len(fields) > 0 {
		return Tokens{}, apperr.Validation(fields)
	}
	user, err := userByID(ctx, s.db, id)
	if err != nil {
		return Tokens{}, err
	}
	if isShared(user.Email) {
		return Tokens{}, errShared
	}
	ok, err := CheckPassword(ctx, current, user.PasswordHash)
	if err != nil {
		return Tokens{}, err
	}
	if !ok {
		return Tokens{}, apperr.Validation(map[string]string{"current_password": "This is not your current password."})
	}
	hash, err := HashPassword(ctx, next)
	if err != nil {
		return Tokens{}, err
	}
	var out Tokens
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		if err := updatePassword(ctx, tx, id, hash); err != nil {
			return err
		}
		if err := revokeAll(ctx, tx, id); err != nil {
			return err
		}
		s.tokens.EndAll(ctx, id)                      // the pages that are open on other devices, too
		out, err = s.issue(ctx, tx, user, uuid.New()) // keep this device logged in
		return err
	})
	return out, err
}

// CurrentRole returns the role of an active user. It implements session.RoleReader.
func (s *Service) CurrentRole(ctx context.Context, id uuid.UUID) (string, error) {
	user, err := userByID(ctx, s.db, id)
	if database.IsNoRows(err) || (err == nil && user.Status != "active") {
		return "", apperr.Unauthorized("Please log in.")
	}
	return user.Role, err
}

// ListUsers returns users for the admin screen.
func (s *Service) ListUsers(ctx context.Context, search string, p httpx.Page) (httpx.List[AdminUser], error) {
	users, total, err := listUsers(ctx, s.db, strings.TrimSpace(search), p)
	return httpx.NewList(users, total, p), err
}

// SetAccess changes a user's role and status.
func (s *Service) SetAccess(ctx context.Context, actor, id uuid.UUID, role, status string) (User, error) {
	fields := map[string]string{}
	if !slices.Contains([]string{session.RoleLearner, session.RoleEditor, session.RoleAdmin}, role) {
		fields["role"] = "Choose learner, editor or admin."
	}
	if status != "active" && status != "suspended" {
		fields["status"] = "Choose active or suspended."
	}
	if len(fields) > 0 {
		return User{}, apperr.Validation(fields)
	}
	// An admin who locks themselves out could leave the platform without any admin.
	if actor == id && (role != session.RoleAdmin || status != "active") {
		return User{}, apperr.Conflict("SELF_LOCKOUT", "You cannot remove your own admin access.")
	}
	var user User
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) (err error) {
		if user, err = setAccess(ctx, tx, id, role, status); err != nil {
			return err
		}
		if isShared(user.Email) {
			return errShared // the change above is rolled back
		}
		if status == "suspended" {
			return revokeAll(ctx, tx, id) // no login can be renewed
		}
		return nil
	})
	if database.IsNoRows(err) {
		return User{}, apperr.NotFound("This user")
	}
	if err == nil {
		if status == "suspended" {
			s.tokens.EndAll(ctx, id)
		}
		s.recorder.Audit(ctx, actor, "set_access:"+role+":"+status, "user", id.String())
	}
	return user, err
}

// issue creates both tokens and stores the hash of the refresh token.
func (s *Service) issue(ctx context.Context, q database.Querier, u User, family uuid.UUID) (Tokens, error) {
	access, err := s.tokens.Sign(session.Principal{UserID: u.ID, Role: u.Role})
	if err != nil {
		return Tokens{}, err
	}
	secret := make([]byte, 32)
	if _, err := rand.Read(secret); err != nil {
		return Tokens{}, err
	}
	refresh := base64.RawURLEncoding.EncodeToString(secret)
	err = insertRefresh(ctx, q, u.ID, family, hashToken(refresh), time.Now().Add(s.refreshTTL))
	return Tokens{Access: access, Refresh: refresh}, err
}

// hashToken makes stored tokens useless to anyone who reads the database. A plain
// SHA-256 is enough here, because the token is already 32 random bytes.
func hashToken(raw string) []byte { h := sha256.Sum256([]byte(raw)); return h[:] }

// ---------- validation ----------

// normalizeEmail makes "  Me@Mail.com" and "me@mail.com" the same account.
func normalizeEmail(e string) string { return strings.ToLower(strings.TrimSpace(e)) }

// checkName adds a message to f when the name is too short or too long.
func checkName(f map[string]string, name string) {
	n := utf8.RuneCountInString(name) // counts letters, so Bangla names are measured fairly
	if n < 2 || n > 100 || strings.ContainsFunc(name, unicode.IsControl) {
		f["name"] = "Enter a name with 2 to 100 characters."
	}
}

// checkEmail adds a message to f when the address cannot be right.
func checkEmail(f map[string]string, email string) {
	addr, err := mail.ParseAddress(email)
	// The parser also accepts "Name <a@b.c>", so compare the result with the input.
	if err != nil || addr.Address != email || len(email) > 254 || !strings.Contains(email[strings.LastIndex(email, "@")+1:], ".") {
		f["email"] = "Enter a valid email address."
	}
}

// checkPassword adds a message to f when the password is too weak.
func checkPassword(f map[string]string, field, p string) {
	n := utf8.RuneCountInString(p)
	if n < 8 || n > 72 || !strings.ContainsFunc(p, unicode.IsLetter) || !strings.ContainsFunc(p, unicode.IsDigit) {
		f[field] = "Use 8 to 72 characters with at least one letter and one number."
	}
}

// checkTarget adds a message to f when the BCS batch cannot be right.
func checkTarget(f map[string]string, target int) {
	if target < 40 || target > 99 {
		f["target_bcs"] = "Choose a BCS batch between 40 and 99."
	}
}

// SharedAccounts are the logins of the seed command. Reviewers and testers use them at
// the same time, so nobody may change their password, role or status.
const (
	SharedAdmin = "admin@bcs.test"
	SharedFree  = "free@bcs.test"
	SharedPro   = "pro@bcs.test"
)

var errShared = apperr.Forbidden("This is a shared test account, so its password and access cannot be changed. Create your own account to try this.")

// isShared says whether an email belongs to one of the shared accounts.
func isShared(email string) bool {
	return email == SharedAdmin || email == SharedFree || email == SharedPro
}

// EnsureUser creates a shared account, or repairs the existing one: name, role, status and
// password become what the seed command says. It returns true for a new account.
func EnsureUser(ctx context.Context, db *pgxpool.Pool, name, email, password, role string) (uuid.UUID, bool, error) {
	user, err := userByEmail(ctx, db, email)
	isNew := database.IsNoRows(err)
	if err != nil && !isNew {
		return uuid.Nil, false, err
	}
	if !isNew {
		if err := restoreUser(ctx, db, user.ID, name, role); err != nil {
			return uuid.Nil, false, err
		}
		if ok, err := CheckPassword(ctx, password, user.PasswordHash); err == nil && ok {
			return user.ID, false, nil
		}
	}
	hash, err := HashPassword(ctx, password)
	if err != nil {
		return uuid.Nil, false, err
	}
	if isNew {
		user, err = insertUser(ctx, db, name, email, hash, 52, role)
		return user.ID, true, err
	}
	if err := updatePassword(ctx, db, user.ID, hash); err != nil {
		return uuid.Nil, false, err
	}
	return user.ID, false, revokeAll(ctx, db, user.ID) // logins with the old password end
}
