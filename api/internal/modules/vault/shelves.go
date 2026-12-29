package vault

import (
	"cmp"
	"context"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

const (
	stubbornFrom = 3                  // misses that make a question stubborn
	oldAfter     = 7 * 24 * time.Hour // without a look at the question
)

// entry is one question of a learner's vault with its place in the syllabus.
type entry struct {
	contracts.QuestionRef
	Active  bool // still to be mastered
	Missed  bool // it has a row in vault_items; a saved question may have none
	Saved   bool
	Streak  int
	Wrong   int
	Skipped int
	Seen    time.Time
}

// in tells whether an entry belongs to a scope. target is the number of right answers in
// a row that masters a question.
func (e entry) in(scope contracts.VaultScope, target int, now time.Time) bool {
	if (scope.SubjectID != 0 && e.SubjectID != scope.SubjectID) || (scope.TopicID != 0 && e.TopicID != scope.TopicID) ||
		(len(scope.Subjects) > 0 && !slices.Contains(scope.Subjects, e.SubjectID)) {
		return false
	}
	switch scope.Set {
	case contracts.SetSaved:
		return e.Saved
	case contracts.SetStubborn:
		return e.Active && e.Wrong+e.Skipped >= stubbornFrom
	case contracts.SetAlmost:
		return e.Active && e.Streak > 0 && e.Streak == target-1
	case contracts.SetSkipped:
		return e.Active && e.Wrong == 0
	case contracts.SetOld:
		return e.Active && now.Sub(e.Seen) >= oldAfter
	}
	return e.Active
}

// target is the setting that says how many right answers in a row are needed.
func (s *Service) target(ctx context.Context) int {
	return max(s.settings.Int(ctx, "vault_mastery_target", defaultTarget), 1)
}

// entries loads the whole vault of a learner. Questions that an admin deleted are left out.
func (s *Service) entries(ctx context.Context, userID uuid.UUID) ([]entry, error) {
	index, err := s.bank.Index(ctx)
	if err != nil {
		return nil, err
	}
	refs := make(map[int64]contracts.QuestionRef, len(index))
	for _, q := range index {
		refs[q.ID] = q
	}
	rows, err := s.db.Query(ctx, `SELECT COALESCE(v.question_id, m.question_id), COALESCE(v.status = 'active', false), v.question_id IS NOT NULL, m.question_id IS NOT NULL,
			COALESCE(v.correct_streak, 0), COALESCE(v.wrong_count, 0), COALESCE(v.skipped_count, 0), COALESCE(v.last_seen_at, m.saved_at)
		FROM (SELECT * FROM vault_items WHERE user_id = $1) v FULL JOIN (SELECT * FROM saved_questions WHERE user_id = $1) m ON m.question_id = v.question_id`, userID)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (e entry, err error) {
		err = row.Scan(&e.ID, &e.Active, &e.Missed, &e.Saved, &e.Streak, &e.Wrong, &e.Skipped, &e.Seen)
		return e, err
	})
	if err != nil {
		return nil, err
	}
	list = slices.DeleteFunc(list, func(e entry) bool { _, usable := refs[e.ID]; return !usable })
	for i := range list {
		list[i].QuestionRef = refs[list[i].ID]
	}
	return list, nil
}

// DueQuestions returns the questions of a scope, those not seen for the longest time first.
// It implements contracts.VaultSource.
func (s *Service) DueQuestions(ctx context.Context, userID uuid.UUID, scope contracts.VaultScope, limit int) ([]int64, error) {
	if err := checkSet(scope.Set); err != nil {
		return nil, err
	}
	all, err := s.entries(ctx, userID)
	if err != nil {
		return nil, err
	}
	target, now := s.target(ctx), time.Now()
	all = slices.DeleteFunc(all, func(e entry) bool { return !e.in(scope, target, now) })
	slices.SortFunc(all, func(a, b entry) int { return cmp.Or(a.Seen.Compare(b.Seen), cmp.Compare(a.ID, b.ID)) })
	var ids []int64
	for _, e := range all[:min(limit, len(all))] {
		ids = append(ids, e.ID)
	}
	return ids, nil
}

// checkSet refuses unknown names, so a typing mistake does not silently mean "everything".
func checkSet(name string) error {
	if name != "" && !slices.Contains([]string{contracts.SetStubborn, contracts.SetAlmost, contracts.SetSkipped, contracts.SetOld, contracts.SetSaved}, name) {
		return apperr.Validation(map[string]string{"set": "This set does not exist."})
	}
	return nil
}

// Count says how many questions of a subject or topic wait, and why.
type Count struct {
	Active   int `json:"active"`   // wrong + skipped
	Wrong    int `json:"wrong"`    // answered wrong at least once
	Skipped  int `json:"skipped"`  // only ever left empty
	Almost   int `json:"almost"`   // one right answer is missing
	Mastered int `json:"mastered"` // done
	Saved    int `json:"saved"`    // marked for review
}

// add counts one entry.
func (c *Count) add(e entry, target int) {
	switch {
	case e.Active && e.Wrong > 0:
		c.Active, c.Wrong = c.Active+1, c.Wrong+1
	case e.Active:
		c.Active, c.Skipped = c.Active+1, c.Skipped+1
	case e.Missed:
		c.Mastered++
	}
	if e.in(contracts.VaultScope{Set: contracts.SetAlmost}, target, time.Time{}) {
		c.Almost++
	}
	if e.Saved {
		c.Saved++
	}
}

// TopicShelf is one topic with its questions counted.
type TopicShelf struct {
	contracts.Topic
	Count
	LastSeen *time.Time `json:"last_seen_at"` // null when nothing waits here
}

// SubjectShelf is one subject with its topics.
type SubjectShelf struct {
	contracts.Subject
	Count
	Topics []TopicShelf `json:"topics"`
}

// Shelves is the whole vault, sorted by subject and topic.
type Shelves struct {
	Count
	Target   int            `json:"mastery_target"`
	Sets     map[string]int `json:"sets"`
	Subjects []SubjectShelf `json:"subjects"`
}

// Shelves counts the vault per subject and topic. Subjects without questions are left out.
func (s *Service) Shelves(ctx context.Context, userID uuid.UUID) (Shelves, error) {
	out := Shelves{Target: s.target(ctx), Sets: map[string]int{}, Subjects: []SubjectShelf{}}
	all, err := s.entries(ctx, userID)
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
	now, byTopic := time.Now(), map[int]*TopicShelf{}
	for _, e := range all {
		out.add(e, out.Target)
		for _, set := range []string{contracts.SetStubborn, contracts.SetAlmost, contracts.SetSkipped, contracts.SetOld, contracts.SetSaved} {
			if e.in(contracts.VaultScope{Set: set}, out.Target, now) {
				out.Sets[set]++
			}
		}
		shelf := byTopic[e.TopicID]
		if shelf == nil {
			shelf = &TopicShelf{}
			byTopic[e.TopicID] = shelf
		}
		shelf.add(e, out.Target)
		if e.Active && (shelf.LastSeen == nil || e.Seen.After(*shelf.LastSeen)) {
			shelf.LastSeen = &e.Seen
		}
	}
	for _, subject := range subjects { // in syllabus order
		group := SubjectShelf{Subject: subject}
		for _, t := range topics {
			shelf := byTopic[t.ID]
			if t.SubjectID != subject.ID || shelf == nil {
				continue
			}
			shelf.Topic = t
			group.Topics = append(group.Topics, *shelf)
			c := shelf.Count
			group.Active, group.Wrong, group.Skipped = group.Active+c.Active, group.Wrong+c.Wrong, group.Skipped+c.Skipped
			group.Almost, group.Mastered, group.Saved = group.Almost+c.Almost, group.Mastered+c.Mastered, group.Saved+c.Saved
		}
		if len(group.Topics) == 0 {
			continue
		}
		slices.SortStableFunc(group.Topics, func(a, b TopicShelf) int { return cmp.Compare(b.Active, a.Active) }) // most work first
		out.Subjects = append(out.Subjects, group)
	}
	return out, nil
}

// Item is one question on a shelf. The answer is included for studying: the learner has
// seen it before, on the result page of the exam.
type Item struct {
	QuestionID    int64              `json:"question_id"`
	Subject       string             `json:"subject"`
	SubjectBn     string             `json:"subject_bn"`
	Topic         string             `json:"topic"`
	TopicBn       string             `json:"topic_bn"`
	BCS           int                `json:"bcs_no"`
	Body          string             `json:"body"`
	Answer        string             `json:"answer"`
	Explanation   string             `json:"explanation"`
	Sources       []contracts.Source `json:"sources"`
	Mastered      bool               `json:"mastered"`
	Saved         bool               `json:"saved"`
	CorrectStreak int                `json:"correct_streak"`
	WrongCount    int                `json:"wrong_count"`
	SkippedCount  int                `json:"skipped_count"`
	LastSeenAt    time.Time          `json:"last_seen_at"`
}

// Page is one page of questions with the numbers of the whole vault.
type Page struct {
	Active   int              `json:"active"`
	Mastered int              `json:"mastered"`
	Target   int              `json:"mastery_target"`
	List     httpx.List[Item] `json:"list"`
}

// List returns the questions of a scope. status "mastered" shows what is done already.
func (s *Service) List(ctx context.Context, userID uuid.UUID, status string, scope contracts.VaultScope, p httpx.Page) (Page, error) {
	out := Page{Target: s.target(ctx)}
	if err := checkSet(scope.Set); err != nil {
		return out, err
	}
	all, err := s.entries(ctx, userID)
	if err != nil {
		return out, err
	}
	var shown []entry
	now := time.Now()
	for _, e := range all {
		mastered := e.Missed && !e.Active
		if e.Active {
			out.Active++
		} else if mastered {
			out.Mastered++
		}
		if status == "mastered" {
			e.Active = mastered // the filter below looks at open questions, so mastered ones take their place
		}
		if e.in(scope, out.Target, now) {
			e.Active = e.Missed && !mastered
			shown = append(shown, e)
		}
	}
	// The questions missed most often come first.
	slices.SortFunc(shown, func(a, b entry) int {
		return cmp.Or(cmp.Compare(b.Wrong+b.Skipped, a.Wrong+a.Skipped), b.Seen.Compare(a.Seen), cmp.Compare(a.ID, b.ID))
	})
	total := len(shown)
	shown = shown[min(p.Offset(), total):min(p.Offset()+p.Size, total)]
	ids := make([]int64, len(shown))
	for i, e := range shown {
		ids[i] = e.ID
	}
	questions, err := s.bank.LoadAll(ctx, ids) // the text belongs to the catalog module
	if err != nil {
		return out, err
	}
	items := make([]Item, len(shown))
	for i, e := range shown {
		q := questions[e.ID]
		items[i] = Item{QuestionID: e.ID, Subject: q.SubjectName, SubjectBn: q.SubjectNameBn, Topic: q.Topic, TopicBn: q.TopicBn, BCS: q.BCS, Body: q.Body,
			Answer: q.Option(q.Correct), Explanation: q.Explanation, Sources: q.Sources, Mastered: e.Missed && !e.Active, Saved: e.Saved,
			CorrectStreak: e.Streak, WrongCount: e.Wrong, SkippedCount: e.Skipped, LastSeenAt: e.Seen}
	}
	out.List = httpx.NewList(items, total, p)
	return out, nil
}

// Save marks a question, like "Mark for Review" does in an exam. Saving it twice is no problem.
func (s *Service) Save(ctx context.Context, userID uuid.UUID, questionID int64) error {
	_, err := s.db.Exec(ctx, `INSERT INTO saved_questions (user_id, question_id) VALUES ($1, $2)
		ON CONFLICT (user_id, question_id) DO UPDATE SET saved_at = now()`, userID, questionID)
	if database.IsForeignKey(err) {
		return apperr.NotFound("This question")
	}
	return err
}

// Unsave removes a question from the marked ones. Removing it twice is no problem.
func (s *Service) Unsave(ctx context.Context, userID uuid.UUID, questionID int64) error {
	_, err := s.db.Exec(ctx, `DELETE FROM saved_questions WHERE user_id = $1 AND question_id = $2`, userID, questionID)
	return err
}
