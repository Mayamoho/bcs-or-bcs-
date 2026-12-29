package catalog

import (
	"context"
	"fmt"
	"io"
	"net/url"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

const (
	indexKey    = "catalog:index:3" // 3: with topics and the past exam
	officialKey = "catalog:official:3"
	treeKey     = "catalog:tree:2"
)

// subjectInfo is what we know about an official subject.
type subjectInfo struct {
	Bn    string
	Marks int // marks in the 200-mark preliminary
	Order int
}

// officialSubjects follows the BPSC preliminary syllabus of the 50th BCS.
var officialSubjects = map[string]subjectInfo{
	"Bangla Language & Literature":      {"বাংলা ভাষা ও সাহিত্য", 30, 1},
	"English Language & Literature":     {"ইংরেজি ভাষা ও সাহিত্য", 30, 2},
	"Bangladesh Affairs":                {"বাংলাদেশ বিষয়াবলি", 25, 3},
	"International Affairs":             {"আন্তর্জাতিক বিষয়াবলি", 25, 4},
	"Geography, Environment & Disaster": {"ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা", 10, 5},
	"General Science":                   {"সাধারণ বিজ্ঞান", 15, 6},
	"Computer & ICT":                    {"কম্পিউটার ও তথ্যপ্রযুক্তি", 15, 7},
	"Mathematical Reasoning":            {"গাণিতিক যুক্তি", 20, 8},
	"Mental Ability":                    {"মানসিক দক্ষতা", 15, 9},
	"Ethics & Good Governance":          {"নৈতিকতা, মূল্যবোধ ও সুশাসন", 15, 10},
}

// topicsBn holds the Bangla names of the topics in our question files.
var topicsBn = map[string]string{
	"Literature": "সাহিত্য", "Grammar": "ব্যাকরণ", "Vocabulary": "শব্দভান্ডার",
	"History": "ইতিহাস", "Constitution": "সংবিধান", "Culture": "সংস্কৃতি", "Heritage": "ঐতিহ্য", "Geography": "ভূগোল", "Economy": "অর্থনীতি",
	"Organisations": "আন্তর্জাতিক সংস্থা", "World": "বিশ্ব পরিচিতি", "Environment": "পরিবেশ", "Disaster": "দুর্যোগ ব্যবস্থাপনা",
	"Chemistry": "রসায়ন", "Biology": "জীববিজ্ঞান", "Physics": "পদার্থবিজ্ঞান",
	"Hardware": "হার্ডওয়্যার", "Basics": "প্রাথমিক ধারণা", "Internet": "ইন্টারনেট", "Memory": "মেমোরি", "Logic": "লজিক গেট", "Numbers": "সংখ্যা",
	"Percentage": "শতকরা", "Algebra": "বীজগণিত", "Average": "গড়", "Geometry": "জ্যামিতি", "Speed": "গতিবেগ", "Profit": "লাভ-ক্ষতি",
	"Interest": "সুদকষা", "Ratio": "অনুপাত", "Probability": "সম্ভাব্যতা", "Counting": "বিন্যাস ও সমাবেশ", "Work": "কাজ ও সময়",
	"Series": "ধারা", "Analogy": "সাদৃশ্য", "Odd one": "ভিন্নটি বাছাই", "Direction": "দিক নির্ণয়", "Coding": "কোডিং", "Calendar": "দিন ও তারিখ",
	"Clock": "ঘড়ি", "Relations": "সম্পর্ক নির্ণয়", "Position": "অবস্থান নির্ণয়",
	"Governance": "সুশাসন", "Ethics": "নৈতিকতা",
}

// Service holds the question bank rules.
type Service struct {
	db       *pgxpool.Pool
	cache    cache.Store
	recorder contracts.Recorder
	search   searcher
}

// NewService creates the service.
func NewService(db *pgxpool.Pool, c cache.Store, rec contracts.Recorder) *Service {
	return &Service{db: db, cache: c, recorder: rec}
}

// Index returns the ID and subject of every usable question. It is small, so it
// can be cached and shuffled in memory instead of sorting the table at random.
func (s *Service) Index(ctx context.Context) ([]contracts.QuestionRef, error) {
	return cache.Remember(ctx, s.cache, indexKey, 10*time.Minute, func(ctx context.Context) ([]contracts.QuestionRef, error) {
		return questionIndex(ctx, s.db, "")
	})
}

// Official returns the ID and subject of the questions that MARKORA supplied.
func (s *Service) Official(ctx context.Context) ([]contracts.QuestionRef, error) {
	return cache.Remember(ctx, s.cache, officialKey, 10*time.Minute, func(ctx context.Context) ([]contracts.QuestionRef, error) {
		return questionIndex(ctx, s.db, "official")
	})
}

// LoadAll returns full questions, including deleted ones.
func (s *Service) LoadAll(ctx context.Context, ids []int64) (map[int64]contracts.Question, error) {
	return loadQuestions(ctx, s.db, ids)
}

// Tree returns subjects with their topics.
func (s *Service) Tree(ctx context.Context) ([]SubjectTree, error) {
	return cache.Remember(ctx, s.cache, treeKey, 10*time.Minute, func(ctx context.Context) ([]SubjectTree, error) {
		return subjectTree(ctx, s.db)
	})
}

// Subjects returns the subjects only.
func (s *Service) Subjects(ctx context.Context) ([]contracts.Subject, error) {
	tree, err := s.Tree(ctx)
	out := make([]contracts.Subject, len(tree))
	for i, t := range tree {
		out[i] = t.Subject
	}
	return out, err
}

// Topics returns the topics of all subjects.
func (s *Service) Topics(ctx context.Context) ([]contracts.Topic, error) {
	tree, err := s.Tree(ctx)
	var out []contracts.Topic
	for _, subject := range tree {
		for _, t := range subject.Topics {
			out = append(out, contracts.Topic{ID: t.ID, SubjectID: t.SubjectID, Name: t.Name, NameBn: t.NameBn})
		}
	}
	return out, err
}

// changed clears the cache after an edit and writes the audit log.
func (s *Service) changed(ctx context.Context, actor uuid.UUID, action, entity, id string) {
	s.cache.Delete(ctx, indexKey, officialKey, treeKey, searchKey)
	s.search.forget()
	s.recorder.Audit(ctx, actor, action, entity, id)
}

// SaveSubject adds or changes a subject.
func (s *Service) SaveSubject(ctx context.Context, actor uuid.UUID, in SubjectTree) (int, error) {
	in.Name, in.NameBn = strings.TrimSpace(in.Name), strings.TrimSpace(in.NameBn)
	fields := map[string]string{}
	if !between(in.Name, 2, 120) {
		fields["name"] = "Enter a name with 2 to 120 characters."
	}
	if in.SyllabusMarks < 0 || in.SyllabusMarks > 200 {
		fields["syllabus_marks"] = "Enter 0 to 200 marks."
	}
	if len(fields) > 0 {
		return 0, apperr.Validation(fields)
	}
	id, err := saveSubject(ctx, s.db, in)
	return s.finishSave(ctx, actor, "subject", id, err)
}

// SaveTopic adds or changes a topic.
func (s *Service) SaveTopic(ctx context.Context, actor uuid.UUID, in Topic) (int, error) {
	in.Name, in.NameBn = strings.TrimSpace(in.Name), strings.TrimSpace(in.NameBn)
	if !between(in.Name, 2, 120) || !between(in.NameBn, 0, 120) {
		return 0, apperr.Validation(map[string]string{"name": "Enter a name with 2 to 120 characters."})
	}
	id, err := saveTopic(ctx, s.db, in)
	if database.IsForeignKey(err) {
		return 0, apperr.Validation(map[string]string{"subject_id": "Choose a subject."})
	}
	return s.finishSave(ctx, actor, "topic", id, err)
}

// finishSave turns database errors of both save functions into clear messages.
func (s *Service) finishSave(ctx context.Context, actor uuid.UUID, what string, id int, err error) (int, error) {
	switch {
	case database.IsNoRows(err):
		return 0, apperr.NotFound("This " + what)
	case database.IsUnique(err):
		return 0, apperr.Validation(map[string]string{"name": "This name is already used."})
	case err != nil:
		return 0, err
	}
	s.changed(ctx, actor, "save", what, fmt.Sprint(id))
	return id, nil
}

// Remove deletes a subject or a topic that is not in use.
func (s *Service) Remove(ctx context.Context, actor uuid.UUID, what string, id int) error {
	n, err := deleteRow(ctx, s.db, what+"s", id) // "subject" -> table "subjects"
	if database.IsForeignKey(err) {
		inside := map[string]string{"subject": "topics", "topic": "questions"}[what]
		return apperr.Conflict("IN_USE", fmt.Sprintf("This %s still has %s. Move or delete them first. Questions that were used in past exams keep their %s.", what, inside, what))
	}
	if err != nil {
		return err
	}
	if n == 0 {
		return apperr.NotFound("This " + what)
	}
	s.changed(ctx, actor, "delete", what, fmt.Sprint(id))
	return nil
}

// Questions lists questions for staff.
func (s *Service) Questions(ctx context.Context, f Filter, p httpx.Page) (httpx.List[AdminQuestion], error) {
	f.Search = strings.TrimSpace(f.Search)
	list, total, err := listQuestions(ctx, s.db, f, p)
	return httpx.NewList(list, total, p), err
}

// Question returns one question for the edit form.
func (s *Service) Question(ctx context.Context, id int64) (AdminQuestion, error) {
	q, err := getQuestion(ctx, s.db, id)
	if database.IsNoRows(err) {
		return q, apperr.NotFound("This question")
	}
	return q, err
}

// SaveQuestion adds or changes a question.
func (s *Service) SaveQuestion(ctx context.Context, actor uuid.UUID, in AdminQuestion) (AdminQuestion, error) {
	for _, p := range []*string{&in.Body, &in.OptionA, &in.OptionB, &in.OptionC, &in.OptionD, &in.Explanation, &in.SimpleExample} {
		*p = strings.TrimSpace(*p)
	}
	fields := map[string]string{}
	if !between(in.Body, 3, 2000) {
		fields["body"] = "Enter a question with 3 to 2,000 characters."
	}
	seen := map[string]string{} // option text -> letter, to find repeated options
	for letter, text := range map[string]string{"a": in.OptionA, "b": in.OptionB, "c": in.OptionC, "d": in.OptionD} {
		if !between(text, 1, 500) {
			fields["option_"+letter] = "Enter an option with 1 to 500 characters."
		} else if other, dup := seen[text]; dup {
			fields["option_"+letter] = "This is the same as option " + strings.ToUpper(other) + "."
		}
		seen[text] = letter
	}
	if !slices.Contains([]string{"A", "B", "C", "D"}, in.Correct) {
		fields["correct_option"] = "Choose the correct option."
	}
	if !between(in.Explanation, 0, 2000) || !between(in.SimpleExample, 0, 2000) {
		fields["explanation"] = "Keep the explanation and the example under 2,000 characters."
	}
	if in.BCS != 0 && !(in.BCS >= 10 && in.BCS <= 99) {
		fields["bcs_no"] = "Enter a number such as 46, or leave it empty."
	}
	if in.TopicID == 0 {
		fields["topic_id"] = "Choose a topic."
	}
	if msg := checkSources(in.Sources); msg != "" {
		fields["sources"] = msg
	}
	if len(fields) > 0 {
		return in, apperr.Validation(fields)
	}
	var id int64
	err := database.WithTx(ctx, s.db, func(tx pgx.Tx) (err error) { id, err = saveQuestion(ctx, tx, in); return err })
	switch {
	case database.IsNoRows(err):
		return in, apperr.NotFound("This question")
	case database.IsUnique(err):
		return in, apperr.Conflict("DUPLICATE", "The same question with the same options already exists.")
	case database.IsForeignKey(err):
		return in, apperr.Validation(map[string]string{"topic_id": "Choose a topic."})
	case err != nil:
		return in, err
	}
	s.changed(ctx, actor, "save", "question", fmt.Sprint(id))
	return getQuestion(ctx, s.db, id)
}

// DeleteQuestion removes a question from new exams.
func (s *Service) DeleteQuestion(ctx context.Context, actor uuid.UUID, id int64) error {
	n, err := removeQuestion(ctx, s.db, id)
	if err != nil {
		return err
	}
	if n == 0 {
		return apperr.NotFound("This question")
	}
	s.changed(ctx, actor, "delete", "question", fmt.Sprint(id))
	return nil
}

// ImportResult says what happened to a CSV file.
type ImportResult struct {
	Added   int        `json:"added"`
	Skipped int        `json:"skipped"` // already in the bank
	Errors  []RowError `json:"errors"`
}

// Import adds questions from a CSV file. refPrefix makes repeated imports safe:
// with a prefix, line ID 17 becomes "markora-17" and is only added once.
func (s *Service) Import(ctx context.Context, actor uuid.UUID, r io.Reader, refPrefix, source string) (ImportResult, error) {
	rows, bad, err := ParseCSV(r)
	if err != nil {
		return ImportResult{}, apperr.Validation(map[string]string{"file": "The file could not be read: " + err.Error() + "."})
	}
	res := ImportResult{Errors: bad}
	if res.Errors == nil {
		res.Errors = []RowError{}
	}
	// One transaction: either the whole file is imported or nothing is.
	err = database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		topics := map[string]int{} // remember topic IDs, so each is looked up once
		for _, row := range rows {
			key := row.Subject + "\x00" + row.Topic
			if _, ok := topics[key]; !ok {
				id, err := ensureTopic(ctx, tx, row.Subject, row.Topic)
				if err != nil {
					return err
				}
				topics[key] = id
			}
			var ref *string
			if refPrefix != "" && row.ID != "" {
				text := refPrefix + "-" + row.ID
				ref = &text
			}
			added, err := importQuestion(ctx, tx, topics[key], row, ref, source)
			if err != nil {
				return fmt.Errorf("line %d: %w", row.Line, err)
			}
			if added {
				res.Added++
			} else {
				res.Skipped++
			}
		}
		return nil
	})
	if err == nil && actor != uuid.Nil {
		s.changed(ctx, actor, "import", "question", fmt.Sprintf("%d added", res.Added))
	} else {
		s.cache.Delete(ctx, indexKey, treeKey)
	}
	return res, err
}

// AddExamples fills the simple_example column for questions that have none.
func (s *Service) AddExamples(ctx context.Context, examples map[string]string) error {
	return database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		for ref, text := range examples {
			if _, err := tx.Exec(ctx, `UPDATE questions SET simple_example = $2 WHERE external_ref = $1 AND simple_example = ''`, ref, text); err != nil {
				return err
			}
		}
		return nil
	})
}

// AddSources stores the checked pages of our question files. Questions that have sources
// already, or that an admin edited, are left alone.
func (s *Service) AddSources(ctx context.Context, byRef map[string][]contracts.Source) error {
	return database.WithTx(ctx, s.db, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, `SELECT id, external_ref FROM questions q WHERE external_ref IS NOT NULL
			AND updated_at = created_at AND NOT EXISTS (SELECT 1 FROM question_sources x WHERE x.question_id = q.id)`)
		if err != nil {
			return err
		}
		type question struct {
			ID  int64
			Ref string
		}
		missing, err := pgx.CollectRows(rows, pgx.RowToStructByPos[question])
		if err != nil {
			return err
		}
		for _, q := range missing {
			if err := saveSources(ctx, tx, q.ID, byRef[q.Ref]); err != nil {
				return err
			}
		}
		return nil
	})
}

// checkSources allows up to three web pages with a title.
func checkSources(sources []contracts.Source) string {
	if len(sources) > 3 {
		return "Enter at most three sources."
	}
	for _, x := range sources {
		u, err := url.Parse(x.URL)
		if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" || len(x.URL) > 1000 {
			return "Each line needs a full web address, for example: Rule of law | https://www.un.org/ruleoflaw/"
		}
		if !between(x.Title, 1, 200) || !between(x.Publisher, 0, 100) {
			return "Each line needs a title with 1 to 200 characters."
		}
	}
	return ""
}

// Report saves a learner's note about a question.
func (s *Service) Report(ctx context.Context, userID uuid.UUID, questionID int64, reason, note string) error {
	fields := map[string]string{}
	if !slices.Contains([]string{"wrong_answer", "typo", "outdated", "unclear"}, reason) {
		fields["reason"] = "Choose a reason."
	}
	if note = strings.TrimSpace(note); !between(note, 0, 500) {
		fields["note"] = "Keep the note under 500 characters."
	}
	if len(fields) > 0 {
		return apperr.Validation(fields)
	}
	err := insertReport(ctx, s.db, questionID, userID, reason, note)
	if database.IsForeignKey(err) {
		return apperr.NotFound("This question")
	}
	return err
}

// Reports lists reports with one status.
func (s *Service) Reports(ctx context.Context, status string, p httpx.Page) (httpx.List[Report], error) {
	if !slices.Contains([]string{"open", "resolved", "rejected"}, status) {
		status = "open"
	}
	list, total, err := listReports(ctx, s.db, status, p)
	return httpx.NewList(list, total, p), err
}

// ResolveReport closes a report.
func (s *Service) ResolveReport(ctx context.Context, actor uuid.UUID, id int64, status string) error {
	if status != "resolved" && status != "rejected" {
		return apperr.Validation(map[string]string{"status": "Choose resolved or rejected."})
	}
	n, err := resolveReport(ctx, s.db, id, status)
	if err != nil {
		return err
	}
	if n == 0 {
		return apperr.NotFound("This report")
	}
	s.recorder.Audit(ctx, actor, status, "report", fmt.Sprint(id))
	return nil
}

// between checks a text length in characters, not bytes, so Bangla is counted fairly.
func between(s string, low, high int) bool {
	n := utf8.RuneCountInString(s)
	return n >= low && n <= high
}
