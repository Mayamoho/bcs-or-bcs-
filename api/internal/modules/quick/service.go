// Package quick owns the small exercises between two exams: flashcards that come back at the
// right moment, and questions for quick games. They never change results or averages.
package quick

import (
	"cmp"
	"context"
	"fmt"
	"math/rand/v2"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

const (
	deckSize  = 20 // cards in one sitting
	roundSize = 40 // questions for one quick game
	boxes     = 5
)

// wait is the number of days until a card of each box comes back. Box 1 comes back tomorrow.
var wait = [boxes]int{1, 2, 4, 8, 16}

// The places a deck can come from.
const (
	FromAll      = ""         // due cards, then mistakes, then new questions
	FromMistakes = "mistakes" // open questions of the vault
	FromPast     = "past"     // facts that a real BCS exam asked
)

// Service holds the rules of quick practice.
type Service struct {
	db       *pgxpool.Pool
	bank     contracts.QuestionBank
	plan     contracts.Entitlements
	vault    contracts.VaultSource
	running  contracts.RunningPapers
	settings contracts.Settings
	recorder contracts.Recorder
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, bank contracts.QuestionBank, plan contracts.Entitlements, vault contracts.VaultSource,
	running contracts.RunningPapers, settings contracts.Settings, rec contracts.Recorder) *Service {
	return &Service{db: db, bank: bank, plan: plan, vault: vault, running: running, settings: settings, recorder: rec}
}

// Card is one question with its answer, for learning.
type Card struct {
	QuestionID  int64              `json:"question_id"`
	Subject     string             `json:"subject"`
	SubjectBn   string             `json:"subject_bn"`
	SubjectID   int                `json:"subject_id"`
	Topic       string             `json:"topic"`
	TopicBn     string             `json:"topic_bn"`
	BCS         int                `json:"bcs_no"`
	Body        string             `json:"body"`
	Options     map[string]string  `json:"options"`
	Correct     string             `json:"correct_option"`
	Explanation string             `json:"explanation"`
	Example     string             `json:"simple_example"`
	Sources     []contracts.Source `json:"sources"`
	Box         int                `json:"box"`   // 0 = a new card
	Saved       bool               `json:"saved"` // filled in only for reading
}

// Deck is what a learner gets in one sitting.
type Deck struct {
	Cards []Card `json:"cards"`
	Left  *int   `json:"left_today"` // null = unlimited
}

// Scope is the part of the bank a learner wants to practise. Zero values mean "any".
type Scope struct {
	SubjectID int
	TopicID   int
	BCS       int
	From      string
}

// has tells whether a question belongs to the scope.
func (s Scope) has(q contracts.QuestionRef) bool {
	return (s.SubjectID == 0 || q.SubjectID == s.SubjectID) && (s.TopicID == 0 || q.TopicID == s.TopicID) &&
		(s.BCS == 0 || q.BCS == s.BCS) && (s.From != FromPast || q.BCS != 0)
}

// Limits are the numbers of the Free plan. They are public, so the plans page shows the truth.
type Limits struct {
	Cards  int `json:"cards_free_daily"`
	Rounds int `json:"rounds_free_daily"`
}

// Limits reads the settings of the admin.
func (s *Service) Limits(ctx context.Context) Limits {
	return Limits{Cards: s.settings.Int(ctx, "cards_free_daily", 20), Rounds: s.settings.Int(ctx, "rounds_free_daily", 5)}
}

// left says how much a learner may still do today. nil means unlimited.
func (s *Service) left(ctx context.Context, userID uuid.UUID) (cards, rounds *int, err error) {
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil || pro {
		return nil, nil, err
	}
	used, err := usageToday(ctx, s.db, userID)
	if err != nil {
		return nil, nil, err
	}
	limits := s.Limits(ctx)
	c, r := max(limits.Cards-used.Cards, 0), max(limits.Rounds-used.Rounds, 0)
	return &c, &r, nil
}

// usedUp is the answer when the Free plan has nothing left for today.
func (s *Service) usedUp(ctx context.Context, userID uuid.UUID, what string, limit int) error {
	s.recorder.Event(ctx, userID, "limit_reached", what)
	return apperr.New(402, "PLAN_LIMIT", fmt.Sprintf("%s: the Free plan includes %d a day. It resets at midnight, or you can go Pro for unlimited practice.", what, limit))
}

// usable returns the questions of a scope. Questions of an exam that is running right now are
// left out, because a card shows the answer.
func (s *Service) usable(ctx context.Context, userID uuid.UUID, scope Scope) (map[int64]contracts.QuestionRef, error) {
	index, err := s.bank.Index(ctx)
	if err != nil {
		return nil, err
	}
	open, err := s.running.RunningQuestions(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := map[int64]contracts.QuestionRef{}
	for _, q := range index {
		if scope.has(q) && !slices.Contains(open, q.ID) {
			out[q.ID] = q
		}
	}
	return out, nil
}

// Deck chooses the next cards: first those that are due, then mistakes, then new questions.
func (s *Service) Deck(ctx context.Context, userID uuid.UUID, scope Scope) (Deck, error) {
	out := Deck{Cards: []Card{}}
	if !slices.Contains([]string{FromAll, FromMistakes, FromPast}, scope.From) {
		return out, apperr.Validation(map[string]string{"from": "Choose all, mistakes or past."})
	}
	left, _, err := s.left(ctx, userID)
	if err != nil {
		return out, err
	}
	size := deckSize
	if out.Left = left; left != nil {
		if *left == 0 {
			return out, s.usedUp(ctx, userID, "Flashcards", s.Limits(ctx).Cards)
		}
		size = min(size, *left)
	}
	usable, err := s.usable(ctx, userID, scope)
	if err != nil {
		return out, err
	}
	cards, err := listCards(ctx, s.db, userID)
	if err != nil {
		return out, err
	}
	mistakes, err := s.vault.DueQuestions(ctx, userID, contracts.VaultScope{SubjectID: scope.SubjectID, TopicID: scope.TopicID}, 200)
	if err != nil {
		return out, err
	}
	picked := choose(usable, cards, mistakes, scope.From, size)
	out.Cards, err = s.load(ctx, picked, cards)
	return out, err
}

// choose puts a deck together. Half of the free places go to mistakes, so there is always
// something new, too.
func choose(usable map[int64]contracts.QuestionRef, cards map[int64]state, mistakes []int64, from string, size int) []int64 {
	var due, wrong, fresh []int64
	for id, c := range cards {
		if _, ok := usable[id]; ok && c.Due {
			due = append(due, id)
		}
	}
	// the longest overdue first; the ID keeps the order stable
	slices.SortFunc(due, func(a, b int64) int { return cmp.Or(cmp.Compare(cards[a].Order, cards[b].Order), cmp.Compare(a, b)) })
	for _, id := range mistakes {
		if _, ok := usable[id]; ok && cards[id].Box == 0 {
			wrong = append(wrong, id)
		}
	}
	if from == FromMistakes {
		due = slices.DeleteFunc(due, func(id int64) bool { return !slices.Contains(mistakes, id) })
	} else {
		for id := range usable {
			if cards[id].Box == 0 && !slices.Contains(wrong, id) {
				fresh = append(fresh, id)
			}
		}
		slices.Sort(fresh) // a map has no order, so sort before the shuffle
		rand.Shuffle(len(fresh), func(a, b int) { fresh[a], fresh[b] = fresh[b], fresh[a] })
	}
	out := due[:min(size, len(due))]
	free := size - len(out)
	part := free
	if from != FromMistakes && len(fresh) > 0 {
		part = max((free+1)/2, free-len(fresh))
	}
	out = append(slices.Clone(out), wrong[:min(part, len(wrong))]...)
	return append(out, fresh[:min(size-len(out), len(fresh))]...)
}

// load reads the full questions in the given order.
func (s *Service) load(ctx context.Context, ids []int64, cards map[int64]state) ([]Card, error) {
	questions, err := s.bank.LoadAll(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]Card, 0, len(ids))
	for _, id := range ids {
		q := questions[id]
		out = append(out, Card{QuestionID: id, Subject: q.SubjectName, SubjectBn: q.SubjectNameBn, SubjectID: q.SubjectID, Topic: q.Topic, TopicBn: q.TopicBn,
			BCS: q.BCS, Body: q.Body, Options: map[string]string{"A": q.OptionA, "B": q.OptionB, "C": q.OptionC, "D": q.OptionD}, Correct: q.Correct,
			Explanation: q.Explanation, Example: q.SimpleExample, Sources: q.Sources, Box: cards[id].Box})
	}
	return out, nil
}

// Reviewed says what happened to a card.
type Reviewed struct {
	Box  int  `json:"box"`
	Days int  `json:"days"` // until the card comes back
	Left *int `json:"left_today"`
}

// Review moves a card to another box: one up when it was known, back to box 1 when not.
func (s *Service) Review(ctx context.Context, userID uuid.UUID, questionID int64, known bool) (Reviewed, error) {
	var out Reviewed
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return out, err
	}
	limit := s.Limits(ctx).Cards
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		counted, err := countCard(ctx, tx, userID, limit, pro)
		if err != nil {
			return err
		}
		if !counted {
			return s.usedUp(ctx, userID, "Flashcards", limit)
		}
		out.Box, err = saveReview(ctx, tx, userID, questionID, known)
		return err
	})
	if database.IsForeignKey(err) {
		return out, apperr.NotFound("This question")
	}
	if err != nil {
		return out, err
	}
	out.Days = wait[out.Box-1]
	out.Left, _, err = s.left(ctx, userID)
	return out, err
}

// Round returns mixed questions for one quick game and counts the game.
func (s *Service) Round(ctx context.Context, userID uuid.UUID, scope Scope) (Deck, error) {
	out := Deck{Cards: []Card{}}
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return out, err
	}
	limit := s.Limits(ctx).Rounds
	counted, err := countRound(ctx, s.db, userID, limit, pro)
	if err != nil {
		return out, err
	}
	if !counted {
		return out, s.usedUp(ctx, userID, "Quick games", limit)
	}
	usable, err := s.usable(ctx, userID, scope)
	if err != nil {
		return out, err
	}
	ids := make([]int64, 0, len(usable))
	for id := range usable {
		ids = append(ids, id)
	}
	slices.Sort(ids)
	rand.Shuffle(len(ids), func(a, b int) { ids[a], ids[b] = ids[b], ids[a] })
	if out.Cards, err = s.load(ctx, ids[:min(roundSize, len(ids))], nil); err != nil {
		return out, err
	}
	_, out.Left, err = s.left(ctx, userID)
	return out, err
}

// Summary is the state of all cards of a learner.
type Summary struct {
	Boxes      [boxes]int `json:"boxes"` // cards in box 1 to 5
	Due        int        `json:"due"`   // waiting today
	Today      int        `json:"reviewed_today"`
	CardsLeft  *int       `json:"cards_left"`  // null = unlimited
	RoundsLeft *int       `json:"rounds_left"` // null = unlimited
}

// Summary counts the cards per box.
func (s *Service) Summary(ctx context.Context, userID uuid.UUID) (Summary, error) {
	var out Summary
	cards, err := listCards(ctx, s.db, userID)
	if err != nil {
		return out, err
	}
	for _, c := range cards {
		out.Boxes[c.Box-1]++
		if c.Due {
			out.Due++
		}
	}
	used, err := usageToday(ctx, s.db, userID)
	if err != nil {
		return out, err
	}
	out.Today = used.Cards
	out.CardsLeft, out.RoundsLeft, err = s.left(ctx, userID)
	return out, err
}
