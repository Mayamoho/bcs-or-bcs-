package exam

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
)

// grace accepts answers shortly after the end, because the last tap needs time to
// travel over a slow connection.
const grace = 5 * time.Second

const configsKey = "exam:configs"

// errNotFound hides whether an attempt belongs to somebody else or does not exist.
var errNotFound = apperr.NotFound("This exam")

// Service runs exams.
type Service struct {
	db        *pgxpool.Pool
	cache     cache.Store
	bank      contracts.QuestionBank
	plan      contracts.Entitlements
	vault     contracts.VaultSource
	recorder  contracts.Recorder
	observers []contracts.AttemptObserver // told about every finished exam (Observer pattern)
	sweeper   *Sweeper
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, c cache.Store, bank contracts.QuestionBank, plan contracts.Entitlements,
	vault contracts.VaultSource, rec contracts.Recorder, observers ...contracts.AttemptObserver) *Service {
	s := &Service{db: db, cache: c, bank: bank, plan: plan, vault: vault, recorder: rec, observers: observers}
	s.sweeper = newSweeper(s)
	return s
}

// Sweeper returns the background job that ends expired exams.
func (s *Service) Sweeper() *Sweeper { return s.sweeper }

// Configs returns the rules of all modes.
func (s *Service) Configs(ctx context.Context) ([]Config, error) {
	return cache.Remember(ctx, s.cache, configsKey, 10*time.Minute, func(ctx context.Context) ([]Config, error) {
		return listConfigs(ctx, s.db)
	})
}

// config returns the rules of one mode.
func (s *Service) config(ctx context.Context, mode string) (Config, error) {
	all, err := s.Configs(ctx)
	if err != nil {
		return Config{}, err
	}
	i := slices.IndexFunc(all, func(c Config) bool { return c.Mode == mode })
	if i < 0 {
		return Config{}, apperr.Validation(map[string]string{"mode": "Choose one of the exam types."})
	}
	return all[i], nil
}

// ModeStatus is an exam type with what this learner may do today.
type ModeStatus struct {
	Config
	Remaining *int       `json:"remaining_today"` // null = unlimited
	ProOnly   bool       `json:"pro_only"`
	RunningID *uuid.UUID `json:"running_attempt_id"`
}

// Modes returns all exam types for the home page.
func (s *Service) Modes(ctx context.Context, userID uuid.UUID) ([]ModeStatus, error) {
	configs, err := s.Configs(ctx)
	if err != nil {
		return nil, err
	}
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return nil, err
	}
	used, err := startedToday(ctx, s.db, userID)
	if err != nil {
		return nil, err
	}
	running, err := runningModes(ctx, s.db, userID)
	if err != nil {
		return nil, err
	}
	out := make([]ModeStatus, 0, len(configs))
	for _, c := range configs {
		m := ModeStatus{Config: c, ProOnly: !pro && c.FreeDailyLimit != nil && *c.FreeDailyLimit == 0}
		if limit := c.limit(pro); limit != nil {
			left := max(*limit-used[c.Mode], 0)
			m.Remaining = &left
		}
		if id, ok := running[c.Mode]; ok {
			m.RunningID = &id
		}
		out = append(out, m)
	}
	return out, nil
}

// limit returns the daily limit that applies to a plan.
func (c Config) limit(pro bool) *int {
	if pro {
		return c.ProDailyLimit
	}
	return c.FreeDailyLimit
}

// checkLimit refuses a start when the plan does not allow another one today.
func (c Config) checkLimit(pro bool, used int) error {
	limit := c.limit(pro)
	switch {
	case limit == nil || used < *limit:
		return nil
	case *limit == 0 && !pro:
		return apperr.ProRequired(c.Title + " is part of Pro.")
	case *limit == 0:
		return apperr.Conflict("MODE_CLOSED", c.Title+" is not available right now.")
	case pro:
		return apperr.New(429, "DAILY_LIMIT", fmt.Sprintf("You reached today's limit of %d for %s. It resets at midnight.", *limit, c.Title))
	}
	return apperr.New(402, "PLAN_LIMIT", fmt.Sprintf("%s: the Free plan includes %d a day. It resets at midnight, or you can go Pro for unlimited practice.", c.Title, *limit))
}

// RunningQuestions returns the questions of all exams that a learner is taking right now. It
// implements contracts.RunningPapers.
func (s *Service) RunningQuestions(ctx context.Context, userID uuid.UUID) ([]int64, error) {
	return runningQuestions(ctx, s.db, userID)
}

// Progress counts the questions of a group and those the learner has answered right once.
type Progress struct {
	Questions int `json:"questions"`
	Right     int `json:"right"`
}

// add counts one more question.
func (p *Progress) add(right bool) {
	p.Questions++
	if right {
		p.Right++
	}
}

// PastPaper is one past exam with the learner's progress in it.
type PastPaper struct {
	BCS int `json:"bcs_no"`
	Progress
}

// PastTopic is one topic in all past exams.
type PastTopic struct {
	contracts.Topic
	Progress
}

// PastSubject is one subject in all past exams.
type PastSubject struct {
	contracts.Subject
	Progress
	Topics []PastTopic `json:"topics"`
}

// PastBank is the shelf of past exams, sorted by year and by topic.
type PastBank struct {
	Papers   []PastPaper   `json:"papers"`   // the newest first
	Subjects []PastSubject `json:"subjects"` // in the order of the syllabus
}

// PastBank lists the past exams and the topics we have questions from.
func (s *Service) PastBank(ctx context.Context, userID uuid.UUID) (PastBank, error) {
	out := PastBank{Papers: []PastPaper{}, Subjects: []PastSubject{}}
	index, err := s.bank.Index(ctx)
	if err != nil {
		return out, err
	}
	subjects, err := s.bank.Subjects(ctx)
	if err != nil {
		return out, err
	}
	topics, err := s.bank.Topics(ctx)
	if err != nil {
		return out, err
	}
	known, err := everRight(ctx, s.db, userID)
	if err != nil {
		return out, err
	}
	// Count every question three times: for its exam, its subject and its topic.
	byBCS, bySubject, byTopic := map[int]*Progress{}, map[int]*Progress{}, map[int]*Progress{}
	count := func(group map[int]*Progress, key int, right bool) {
		if group[key] == nil {
			group[key] = &Progress{}
		}
		group[key].add(right)
	}
	for _, q := range index {
		if q.BCS != 0 {
			count(byBCS, q.BCS, known[q.ID])
			count(bySubject, q.SubjectID, known[q.ID])
			count(byTopic, q.TopicID, known[q.ID])
		}
	}
	for no, p := range byBCS {
		out.Papers = append(out.Papers, PastPaper{no, *p})
	}
	slices.SortFunc(out.Papers, func(a, b PastPaper) int { return cmp.Compare(b.BCS, a.BCS) })
	for _, subject := range subjects {
		if bySubject[subject.ID] == nil {
			continue
		}
		row := PastSubject{Subject: subject, Progress: *bySubject[subject.ID]}
		for _, t := range topics {
			if p := byTopic[t.ID]; p != nil && t.SubjectID == subject.ID {
				row.Topics = append(row.Topics, PastTopic{t, *p})
			}
		}
		// the topic with the most questions first, because it was asked most
		slices.SortStableFunc(row.Topics, func(a, b PastTopic) int { return cmp.Compare(b.Questions, a.Questions) })
		out.Subjects = append(out.Subjects, row)
	}
	return out, nil
}

// StartInput is what the learner chose.
type StartInput struct {
	Mode      string `json:"mode"`
	SubjectID int    `json:"subject_id"` // short sets only (daily practice, vault, past BCS); 0 = all subjects
	TopicID   int    `json:"topic_id"`   // the same for one topic
	Set       string `json:"set"`        // vault only: one of the contracts.Set names
	BCS       int    `json:"bcs_no"`     // past BCS only: one exam, or 0 for a mix of all
	All       bool   `json:"all"`        // past BCS only: every question of that exam in one sitting
}

// maxPaper is the longest exam. The database and the answer sheet know 200 places.
const maxPaper = 200

// Start returns the running exam of this mode or creates a new one.
func (s *Service) Start(ctx context.Context, userID uuid.UUID, in StartInput) (uuid.UUID, bool, error) {
	cfg, err := s.config(ctx, in.Mode)
	if err != nil {
		return uuid.Nil, false, err
	}
	if (in.SubjectID != 0 || in.TopicID != 0) && slices.Contains([]string{contracts.ModeFullMock, contracts.ModeQuickRun, contracts.ModeModelTest}, in.Mode) {
		return uuid.Nil, false, apperr.Validation(map[string]string{"subject_id": "Mocks, model tests and commute runs always cover all subjects."})
	}
	if in.BCS != 0 && in.Mode != contracts.ModePastBCS {
		return uuid.Nil, false, apperr.Validation(map[string]string{"bcs_no": "Only Past BCS Practice can be limited to one exam."})
	}
	if in.All && in.BCS == 0 {
		return uuid.Nil, false, apperr.Validation(map[string]string{"bcs_no": "Choose the exam whose questions you want."})
	}
	if in.Set != "" && in.Mode != contracts.ModeVaultRetry {
		return uuid.Nil, false, apperr.Validation(map[string]string{"set": "Only the Mistake Vault has sets."})
	}
	pro, err := s.plan.IsPro(ctx, userID)
	if err != nil {
		return uuid.Nil, false, err
	}
	// Everything slow happens before the transaction, to keep the lock short.
	selector, err := s.selector(ctx, userID, cfg, in)
	if err != nil {
		return uuid.Nil, false, err
	}
	var attempt Attempt
	var created bool
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		if err := lockStart(ctx, tx, userID, in.Mode); err != nil { // a double tap waits here
			return err
		}
		attempt, err = runningAttempt(ctx, tx, userID, in.Mode)
		if err == nil && attempt.Remaining > 0 {
			return nil // continue the exam that is already running
		}
		if err == nil { // its time is over but nobody closed it yet
			if err := s.finish(ctx, tx, attempt); err != nil {
				return err
			}
		} else if !database.IsNoRows(err) {
			return err
		}
		used, err := startedToday(ctx, tx, userID)
		if err != nil {
			return err
		}
		if err := cfg.checkLimit(pro, used[in.Mode]); err != nil {
			return err
		}
		count := cfg.QuestionCount
		if in.All {
			count = maxPaper // as many as this exam has
		}
		ids := selector.Pick(count)
		if len(ids) == 0 {
			return emptyError(in.Mode)
		}
		// A shorter paper gets less time and a longer one more, so the pace stays the same.
		seconds := max(cfg.DurationSeconds*len(ids)/cfg.QuestionCount, 60)
		if attempt, err = insertAttempt(ctx, tx, userID, cfg, len(ids), seconds); err != nil {
			return err
		}
		stored, err := insertQuestions(ctx, tx, attempt.ID, ids)
		if err != nil {
			return err
		}
		if int(stored) != len(ids) { // a question was deleted a moment ago
			return apperr.Conflict("BANK_CHANGED", "The question bank changed just now. Please start again.")
		}
		created = true
		return nil
	})
	if err != nil {
		if e := apperr.From(err); e != nil && e.Status == 402 {
			s.recorder.Event(ctx, userID, "limit_reached", in.Mode) // the moment an upgrade makes sense
		}
		return uuid.Nil, false, err
	}
	s.sweeper.Notify(time.Duration(attempt.Remaining * float64(time.Second)))
	return attempt.ID, created, nil
}

// emptyError explains why no question could be picked.
func emptyError(mode string) error {
	if mode == contracts.ModeVaultRetry {
		return apperr.Conflict("VAULT_EMPTY", "Your Mistake Vault has nothing to retry. Take an exam first.")
	}
	return apperr.Conflict("BANK_EMPTY", "There are no questions for this choice yet.")
}

// selector chooses the picking strategy for a mode.
func (s *Service) selector(ctx context.Context, userID uuid.UUID, cfg Config, in StartInput) (Selector, error) {
	if cfg.Mode == contracts.ModeVaultRetry {
		ids, err := s.vault.DueQuestions(ctx, userID, contracts.VaultScope{SubjectID: in.SubjectID, TopicID: in.TopicID, Set: in.Set}, cfg.QuestionCount)
		return fixedSelector(ids), err
	}
	index, err := s.bank.Index(ctx)
	if err != nil {
		return nil, err
	}
	if cfg.Mode == contracts.ModePastBCS { // only facts that a real exam asked, and only the chosen exam and topic
		index = slices.DeleteFunc(slices.Clone(index), func(q contracts.QuestionRef) bool {
			return q.BCS == 0 || (in.BCS != 0 && q.BCS != in.BCS) || (in.TopicID != 0 && q.TopicID != in.TopicID)
		})
	}
	subjects, err := s.bank.Subjects(ctx)
	if err != nil {
		return nil, err
	}
	only := in.SubjectID
	if in.TopicID != 0 { // the topic decides the subject
		i := slices.IndexFunc(index, func(q contracts.QuestionRef) bool { return q.TopicID == in.TopicID })
		if i < 0 {
			return fixedSelector(nil), nil // no questions, so Start explains it
		}
		only = index[i].SubjectID
	}
	seen, err := seenCounts(ctx, s.db, userID)
	return bankSelector{index: index, subjects: subjects, seen: seen, only: only, topic: in.TopicID}, err
}

// QuestionView is a question while the exam runs. It has no answer key.
type QuestionView struct {
	Position  int               `json:"position"`
	ID        int64             `json:"id"`
	Subject   string            `json:"subject"`
	SubjectBn string            `json:"subject_bn"`
	BCS       int               `json:"bcs_no"` // the exam that asked this fact, or 0
	Body      string            `json:"body"`
	Options   map[string]string `json:"options"`
	Selected  *string           `json:"selected_option"`
	Marked    bool              `json:"is_marked"`
	Guess     bool              `json:"is_guess"`
}

// View is a running exam. When the exam is over, only the ID and status are set
// and the page goes to the result.
type View struct {
	ID           uuid.UUID      `json:"id"`
	Mode         string         `json:"mode"`
	Title        string         `json:"title"`
	Status       string         `json:"status"`
	RemainingMS  int64          `json:"remaining_ms"`
	MarksCorrect int            `json:"marks_correct_x100"`
	MarksWrong   int            `json:"marks_wrong_x100"`
	LastSeq      int64          `json:"last_seq"`
	Questions    []QuestionView `json:"questions"`
}

// View returns an exam for the exam page.
func (s *Service) View(ctx context.Context, userID, id uuid.UUID) (View, error) {
	a, err := s.owned(ctx, s.db, userID, id, false)
	if err != nil {
		return View{}, err
	}
	if a.Status == "in_progress" && a.Remaining <= 0 {
		if err := s.CloseExpired(ctx, id); err != nil {
			return View{}, err
		}
		a.Status = "auto_submitted"
	}
	v := View{ID: a.ID, Mode: a.Mode, Status: a.Status, MarksCorrect: a.Rules.MarksCorrect, MarksWrong: a.Rules.MarksWrong, Questions: []QuestionView{}}
	if a.Status != "in_progress" {
		return v, nil
	}
	cfg, err := s.config(ctx, a.Mode)
	if err != nil {
		return View{}, err
	}
	v.Title, v.RemainingMS = cfg.Title, int64(a.Remaining*1000)
	answers, err := listAnswers(ctx, s.db, id)
	if err != nil {
		return View{}, err
	}
	ids := make([]int64, len(answers))
	for i, x := range answers {
		ids[i] = x.QuestionID
	}
	questions, err := s.bank.LoadAll(ctx, ids) // also deleted ones: this paper is already fixed
	if err != nil {
		return View{}, err
	}
	for _, x := range answers {
		q := questions[x.QuestionID]
		v.LastSeq = max(v.LastSeq, x.Seq)
		v.Questions = append(v.Questions, QuestionView{Position: x.Position, ID: q.ID, Subject: q.SubjectName, SubjectBn: q.SubjectNameBn, BCS: q.BCS, Body: q.Body,
			Options:  map[string]string{"A": q.OptionA, "B": q.OptionB, "C": q.OptionC, "D": q.OptionD},
			Selected: x.Selected, Marked: x.Marked, Guess: x.Guess})
	}
	return v, nil
}

// owned loads an attempt and hides attempts of other learners.
func (s *Service) owned(ctx context.Context, q database.Querier, userID, id uuid.UUID, lock bool) (Attempt, error) {
	a, err := getAttempt(ctx, q, id, lock)
	if database.IsNoRows(err) || (err == nil && a.UserID != userID) {
		return a, errNotFound
	}
	return a, err
}

// Save stores answers while the exam runs and returns the milliseconds left.
func (s *Service) Save(ctx context.Context, userID, id uuid.UUID, changes []Change) (int64, error) {
	clean, err := newest(changes)
	if err != nil {
		return 0, err
	}
	var left int64
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		a, err := s.owned(ctx, tx, userID, id, true) // the lock keeps submit and save apart
		if err != nil {
			return err
		}
		if a.Status != "in_progress" || a.Remaining < -grace.Seconds() {
			return apperr.Conflict("EXAM_OVER", "This exam has ended, so answers can no longer change.")
		}
		left = max(int64(a.Remaining*1000), 0)
		return saveChanges(ctx, tx, id, clean)
	})
	return left, err
}

// newest checks a batch and keeps only the latest change per question, because one
// SQL UPDATE must not hit the same row twice.
func newest(changes []Change) ([]Change, error) {
	if len(changes) > 400 {
		return nil, apperr.BadRequest("Too many changes in one request.")
	}
	byPosition := map[int]Change{}
	for _, c := range changes {
		if c.Selected != nil && !slices.Contains([]string{"A", "B", "C", "D"}, *c.Selected) {
			return nil, apperr.Validation(map[string]string{"selected_option": "Choose A, B, C or D."})
		}
		if c.Seq < 1 || c.Position < 1 || c.Position > maxPaper {
			return nil, apperr.BadRequest("The change is not valid.")
		}
		if c.Selected == nil {
			c.Guess = false // a guess needs an answer
		}
		if old, ok := byPosition[c.Position]; !ok || c.Seq > old.Seq {
			byPosition[c.Position] = c
		}
	}
	out := make([]Change, 0, len(byPosition))
	for _, c := range byPosition {
		out = append(out, c)
	}
	return out, nil
}

// Submit ends an exam. The last unsaved answers travel in the same request, so a
// weak connection needs only one successful request. Repeating it is harmless.
func (s *Service) Submit(ctx context.Context, userID, id uuid.UUID, changes []Change) error {
	clean, err := newest(changes)
	if err != nil {
		return err
	}
	var finished bool
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		a, err := s.owned(ctx, tx, userID, id, true)
		if err != nil || a.Status != "in_progress" {
			return err // already submitted: nothing to do
		}
		if a.Remaining >= -grace.Seconds() && len(clean) > 0 {
			if err := saveChanges(ctx, tx, id, clean); err != nil {
				return err
			}
		}
		finished = true
		return s.finish(ctx, tx, a)
	})
	if err == nil && finished {
		s.recorder.Event(ctx, userID, "exam_finished", "")
	}
	return err
}

// CloseExpired ends an exam whose time is over. It implements contracts.AttemptCloser.
func (s *Service) CloseExpired(ctx context.Context, id uuid.UUID) error {
	var userID uuid.UUID
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		a, err := getAttempt(ctx, tx, id, true)
		if database.IsNoRows(err) {
			return nil
		}
		if err != nil || a.Status != "in_progress" || a.Remaining > 0 {
			return err // someone else closed it, or it still runs
		}
		userID = a.UserID
		return s.finish(ctx, tx, a)
	})
	if err == nil && userID != uuid.Nil {
		s.recorder.Event(ctx, userID, "exam_finished", "auto")
	}
	return err
}

// finish marks an attempt and tells the observers. The caller holds the row lock,
// so an attempt is marked exactly once.
func (s *Service) finish(ctx context.Context, tx pgx.Tx, a Attempt) error {
	answers, err := listAnswers(ctx, tx, a.ID)
	if err != nil {
		return err
	}
	status := "submitted"
	if a.Remaining <= 0 {
		status = "auto_submitted"
	}
	if err := finishAttempt(ctx, tx, a.ID, status, Mark(answers, a.Rules)); err != nil {
		return err
	}
	event := contracts.FinishedAttempt{AttemptID: a.ID, UserID: a.UserID, Mode: a.Mode}
	for _, x := range answers {
		event.Items = append(event.Items, contracts.FinishedItem{QuestionID: x.QuestionID, Marked: x.Marked,
			Skipped: x.Selected == nil, Correct: x.Selected != nil && *x.Selected == x.Correct})
	}
	for _, o := range s.observers { // same transaction: result and vault are saved together
		if err := o.OnAttemptFinished(ctx, tx, event); err != nil {
			return err
		}
	}
	return nil
}

// SaveConfig changes the rules of a mode. Running exams keep their old rules.
func (s *Service) SaveConfig(ctx context.Context, actor uuid.UUID, c Config) (Config, error) {
	if _, err := s.config(ctx, c.Mode); err != nil {
		return c, apperr.NotFound("This exam type")
	}
	fields := map[string]string{}
	c.Title = strings.TrimSpace(c.Title)
	check := func(field string, value, low, high int) { // one line per number keeps the rules readable
		if value < low || value > high {
			fields[field] = fmt.Sprintf("Enter a value from %d to %d.", low, high)
		}
	}
	if c.Title == "" || len([]rune(c.Title)) > 60 {
		fields["title"] = "Enter a title with 1 to 60 characters."
	}
	check("question_count", c.QuestionCount, 1, maxPaper)
	check("duration_seconds", c.DurationSeconds, 60, 14400)
	check("marks_correct_x100", c.MarksCorrect, 1, 1000)
	check("marks_wrong_x100", c.MarksWrong, 0, 1000)
	check("pass_percent", c.PassPercent, 0, 100)
	if c.FreeDailyLimit != nil {
		check("free_daily_limit", *c.FreeDailyLimit, 0, 1000)
	}
	if c.ProDailyLimit != nil {
		check("pro_daily_limit", *c.ProDailyLimit, 0, 1000)
	}
	if len(fields) > 0 {
		return c, apperr.Validation(fields)
	}
	if err := updateConfig(ctx, s.db, c); err != nil {
		return c, err
	}
	s.cache.Delete(ctx, configsKey) // new exams use the new rules at once
	s.recorder.Audit(ctx, actor, "update", "exam_config", c.Mode)
	return c, nil
}
