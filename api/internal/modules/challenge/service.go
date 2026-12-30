// Package challenge lets friends answer the same questions and compare their scores. Nobody has to
// be online at the same time: everybody plays when there is time, for example on the bus. The exams
// themselves run in the exam module, so clock, saving and marking are the same as everywhere.
package challenge

import (
	"cmp"
	"context"
	"crypto/rand"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

const (
	codeLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // 32 signs without 0, 1, I and O, which look alike
	codeLength  = 8                                  // 32^8 = a million million codes
	openFor     = 7 * 24 * time.Hour
	perDay      = 20 // new challenges of one learner a day
	listSize    = 20
)

// errNotFound is the answer to a wrong code.
var errNotFound = apperr.NotFound("This challenge")

// Service holds the rules of challenges.
type Service struct {
	db    *pgxpool.Pool
	bank  contracts.QuestionBank
	exams contracts.FixedExams
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, bank contracts.QuestionBank, exams contracts.FixedExams) *Service {
	return &Service{db: db, bank: bank, exams: exams}
}

// newCode returns random letters. 32 signs divide 256 evenly, so every sign is equally likely.
func newCode() string {
	raw := make([]byte, codeLength)
	_, _ = rand.Read(raw) // never fails, see crypto/rand
	for i, b := range raw {
		raw[i] = codeLetters[int(b)%len(codeLetters)]
	}
	return string(raw)
}

// Create chooses the questions and returns the code for the link. subjectID 0 means all subjects.
func (s *Service) Create(ctx context.Context, userID uuid.UUID, subjectID, count int, topics []int) (string, error) {
	if count < 0 || count > 100 {
		return "", apperr.Validation(map[string]string{"count": "Choose 1 to 100 questions."})
	}
	if len(topics) > 100 || (len(topics) > 0 && subjectID == 0) {
		return "", apperr.Validation(map[string]string{"topic_ids": "Choose topics with questions from this subject."})
	}
	if subjectID != 0 {
		subjects, err := s.bank.Subjects(ctx)
		if err != nil {
			return "", err
		}
		if !slices.ContainsFunc(subjects, func(x contracts.Subject) bool { return x.ID == subjectID }) {
			return "", apperr.Validation(map[string]string{"subject_id": "Choose a subject of the syllabus."})
		}
	}
	made, err := createdToday(ctx, s.db, userID)
	if err != nil {
		return "", err
	}
	if made >= perDay {
		return "", apperr.New(429, "DAILY_LIMIT", "You have made many challenges today. Please play the open ones first.")
	}
	ids, err := s.exams.PickQuestions(ctx, contracts.ModeChallenge, subjectID, count, topics)
	if err != nil {
		return "", err
	}
	if len(ids) == 0 {
		return "", apperr.Conflict("BANK_EMPTY", "There are no questions for this choice yet.")
	}
	if count > len(ids) {
		return "", apperr.Conflict("BANK_EMPTY", "Choose fewer questions or add more topics.")
	}
	code := newCode()
	return code, insertChallenge(ctx, s.db, code, userID, subjectID, ids, topics, openFor)
}

// find reads a challenge by its code. Small letters are fine, because people type codes too.
func (s *Service) find(ctx context.Context, code string) (Challenge, error) {
	c, err := getChallenge(ctx, s.db, strings.ToUpper(code))
	if database.IsNoRows(err) {
		return c, errNotFound
	}
	return c, err
}

// Invitation is what a visitor may see before the login: who invites, and to what.
type Invitation struct {
	Code      string    `json:"code"`
	By        string    `json:"by"` // a short name, never the full one
	Subject   string    `json:"subject"`
	Topics    string    `json:"topics"`
	TopicsBn  string    `json:"topics_bn"`
	SubjectBn string    `json:"subject_bn"` // both empty = all subjects
	Questions int       `json:"questions"`
	Seconds   int       `json:"seconds"`
	Players   int       `json:"players"`
	ClosesAt  time.Time `json:"closes_at"`
	Open      bool      `json:"open"`
}

// Invite returns the public part of a challenge.
func (s *Service) Invite(ctx context.Context, code string) (Invitation, error) {
	c, err := s.find(ctx, code)
	if err != nil {
		return Invitation{}, err
	}
	return s.invitation(ctx, c)
}

// invitation adds the time of the exam to a challenge.
func (s *Service) invitation(ctx context.Context, c Challenge) (Invitation, error) {
	count, seconds, err := s.exams.Rules(ctx, contracts.ModeChallenge)
	return Invitation{Code: c.Code, By: contracts.ShortName(c.Creator), Subject: c.Subject, SubjectBn: c.SubjectBn, Topics: c.Topics, TopicsBn: c.TopicsBn, Questions: len(c.QuestionIDs),
		Seconds: max(60, seconds*len(c.QuestionIDs)/max(count, 1)), Players: c.Players, ClosesAt: c.ClosesAt, Open: c.Open}, err
}

// Start begins the exam of a learner. Everybody has one try, so a second call returns the same exam.
func (s *Service) Start(ctx context.Context, userID uuid.UUID, code string) (id uuid.UUID, created bool, err error) {
	c, err := s.find(ctx, code)
	if err != nil {
		return id, false, err
	}
	if id, err = attemptOf(ctx, s.db, c.ID, userID); err == nil || !database.IsNoRows(err) {
		return id, false, err
	}
	if !c.Open {
		return id, false, apperr.Conflict("CHALLENGE_CLOSED", "This challenge is over. Make a new one and send it back.")
	}
	// An editor may have deleted a question before anybody played. After the first exam it is kept for
	// the old results, so from then on everybody gets the same list.
	there, err := s.bank.LoadAll(ctx, c.QuestionIDs)
	if err != nil {
		return id, false, err
	}
	ids := slices.DeleteFunc(c.QuestionIDs, func(q int64) bool { _, ok := there[q]; return !ok })
	id, err = s.exams.StartFixed(ctx, userID, contracts.ModeChallenge, ids, func(ctx context.Context, tx pgx.Tx, attemptID uuid.UUID) error {
		return insertPlayer(ctx, tx, c.ID, userID, attemptID)
	})
	if err != nil {
		// A second tap at the same moment: the first one has just started this exam.
		if mine, again := attemptOf(ctx, s.db, c.ID, userID); again == nil {
			return mine, false, nil
		}
		return id, false, err
	}
	return id, true, nil
}

// Row is one player on the board.
type Row struct {
	Rank     int      `json:"rank"` // 0 = not finished yet
	Name     string   `json:"name"`
	Me       bool     `json:"is_me"`
	Finished bool     `json:"finished"`
	Points   *float64 `json:"points"`  // null while the score is secret
	Correct  *int     `json:"correct"` // the same
	Seconds  *int     `json:"seconds"`
}

// Board is a challenge with its players.
type Board struct {
	Invitation
	Mine      bool       `json:"is_mine"`    // made by this learner
	Finished  bool       `json:"finished"`   // the learner's own exam is over
	AttemptID *uuid.UUID `json:"attempt_id"` // the learner's own exam
	Rows      []Row      `json:"rows"`
}

// Board returns the players, the best first. The scores of others stay secret until the learner has
// finished, so nobody knows what is needed to win.
func (s *Service) Board(ctx context.Context, userID uuid.UUID, code string) (Board, error) {
	c, err := s.find(ctx, code)
	if err != nil {
		return Board{}, err
	}
	invitation, err := s.invitation(ctx, c)
	if err != nil {
		return Board{}, err
	}
	players, err := listPlayers(ctx, s.db, c.ID)
	if err != nil {
		return Board{}, err
	}
	out := Board{Invitation: invitation, Mine: c.CreatedBy == userID}
	if i := slices.IndexFunc(players, func(p player) bool { return p.UserID == userID }); i >= 0 {
		out.AttemptID, out.Finished = &players[i].AttemptID, players[i].Finished
	}
	out.Rows = rank(players, userID, out.Finished)
	return out, nil
}

// rank sorts the players: more points first, then less time. Whoever still plays comes last.
// Without show the numbers are left out.
func rank(players []player, me uuid.UUID, show bool) []Row {
	players = slices.Clone(players)
	slices.SortStableFunc(players, func(a, b player) int {
		if a.Finished != b.Finished {
			if a.Finished {
				return -1
			}
			return 1
		}
		return cmp.Or(cmp.Compare(b.Points, a.Points), cmp.Compare(a.Seconds, b.Seconds))
	})
	if !show { // even the order would tell something
		slices.SortStableFunc(players, func(a, b player) int { return a.Joined.Compare(b.Joined) })
	}
	rows := make([]Row, len(players))
	for i, p := range players {
		rows[i] = Row{Name: contracts.ShortName(p.Name), Me: p.UserID == me, Finished: p.Finished}
		if show && p.Finished {
			rows[i].Rank, rows[i].Points, rows[i].Correct, rows[i].Seconds = i+1, &p.Points, &p.Correct, &p.Seconds
			if i > 0 && players[i-1].Points == p.Points && players[i-1].Seconds == p.Seconds {
				rows[i].Rank = rows[i-1].Rank // a real draw
			}
		}
	}
	return rows
}

// Item is one line in the list of a learner's challenges.
type Item struct {
	Invitation
	Mine      bool       `json:"is_mine"`    // made by this learner
	AttemptID *uuid.UUID `json:"attempt_id"` // the exam of this learner; null = not started
	Finished  bool       `json:"finished"`   // and finished
}

// List returns the newest challenges that a learner made or played.
func (s *Service) List(ctx context.Context, userID uuid.UUID) ([]Item, error) {
	rows, err := listChallenges(ctx, s.db, userID, listSize)
	if err != nil {
		return nil, err
	}
	out := make([]Item, len(rows))
	for i, r := range rows {
		invitation, err := s.invitation(ctx, r.Challenge)
		if err != nil {
			return nil, err
		}
		out[i] = Item{Invitation: invitation, Mine: r.CreatedBy == userID, AttemptID: r.AttemptID, Finished: r.Finished}
	}
	return out, nil
}
