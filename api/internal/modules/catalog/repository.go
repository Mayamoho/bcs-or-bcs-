package catalog

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/database"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Topic is a topic with its number of usable questions.
type Topic struct {
	ID        int    `json:"id"`
	SubjectID int    `json:"subject_id"`
	Name      string `json:"name"`
	Questions int    `json:"questions"`
}

// SubjectTree is a subject with its topics.
type SubjectTree struct {
	contracts.Subject
	SortOrder int     `json:"sort_order"`
	Questions int     `json:"questions"`
	Topics    []Topic `json:"topics"`
}

// AdminQuestion is a full question for staff.
type AdminQuestion struct {
	ID            int64     `json:"id"`
	SubjectID     int       `json:"subject_id"`
	Subject       string    `json:"subject"`
	TopicID       int       `json:"topic_id"`
	Topic         string    `json:"topic"`
	Body          string    `json:"body"`
	OptionA       string    `json:"option_a"`
	OptionB       string    `json:"option_b"`
	OptionC       string    `json:"option_c"`
	OptionD       string    `json:"option_d"`
	Correct       string    `json:"correct_option"`
	Explanation   string    `json:"explanation"`
	SimpleExample string    `json:"simple_example"`
	Language      string    `json:"language"`
	Source        string    `json:"source"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// Report is a learner's note about a faulty question.
type Report struct {
	ID         int64     `json:"id"`
	QuestionID int64     `json:"question_id"`
	Body       string    `json:"body"`
	Reason     string    `json:"reason"`
	Note       string    `json:"note"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"created_at"`
}

// questionIndex reads only the ID and the subject of each question, enough to choose
// from. An empty source means "all questions".
func questionIndex(ctx context.Context, q database.Querier, source string) ([]contracts.QuestionRef, error) {
	rows, err := q.Query(ctx, `SELECT q.id, t.subject_id FROM questions q JOIN topics t ON t.id = q.topic_id
		WHERE q.deleted_at IS NULL AND ($1 = '' OR q.source::text = $1) ORDER BY q.id`, source)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[contracts.QuestionRef])
}

// loadQuestions returns full questions, also deleted ones, because old results
// still need to show them.
func loadQuestions(ctx context.Context, q database.Querier, ids []int64) (map[int64]contracts.Question, error) {
	rows, err := q.Query(ctx, `SELECT q.id, s.id, s.name, s.name_bn, t.name, q.body, q.option_a, q.option_b, q.option_c, q.option_d,
			q.correct_option, q.explanation, q.simple_example, q.language, q.source::text
		FROM questions q JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id
		WHERE q.id = ANY($1)`, ids)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[contracts.Question])
	out := make(map[int64]contracts.Question, len(list))
	for _, x := range list {
		out[x.ID] = x
	}
	return out, err
}

// subjectTree reads all subjects and puts their topics into them.
func subjectTree(ctx context.Context, q database.Querier) ([]SubjectTree, error) {
	rows, err := q.Query(ctx, `SELECT id, name, name_bn, syllabus_marks, sort_order FROM subjects ORDER BY sort_order, id`)
	if err != nil {
		return nil, err
	}
	tree, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (SubjectTree, error) {
		s := SubjectTree{Topics: []Topic{}}
		err := row.Scan(&s.ID, &s.Name, &s.NameBn, &s.SyllabusMarks, &s.SortOrder)
		return s, err
	})
	if err != nil {
		return nil, err
	}
	at := map[int]int{} // subject ID -> position in tree
	for i, s := range tree {
		at[s.ID] = i
	}
	rows, err = q.Query(ctx, `SELECT t.id, t.subject_id, t.name, count(q.id) FROM topics t
		LEFT JOIN questions q ON q.topic_id = t.id AND q.deleted_at IS NULL GROUP BY t.id ORDER BY t.name`)
	if err != nil {
		return nil, err
	}
	topics, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Topic])
	for _, t := range topics {
		s := &tree[at[t.SubjectID]]
		s.Topics = append(s.Topics, t)
		s.Questions += t.Questions
	}
	return tree, err
}

// saveSubject adds a subject (ID 0) or changes one, and returns its ID.
func saveSubject(ctx context.Context, q database.Querier, s SubjectTree) (int, error) {
	if s.ID == 0 { // new subject
		err := q.QueryRow(ctx, `INSERT INTO subjects (name, name_bn, syllabus_marks, sort_order) VALUES ($1, $2, $3, $4) RETURNING id`,
			s.Name, s.NameBn, s.SyllabusMarks, s.SortOrder).Scan(&s.ID)
		return s.ID, err
	}
	err := q.QueryRow(ctx, `UPDATE subjects SET name = $2, name_bn = $3, syllabus_marks = $4, sort_order = $5 WHERE id = $1 RETURNING id`,
		s.ID, s.Name, s.NameBn, s.SyllabusMarks, s.SortOrder).Scan(&s.ID)
	return s.ID, err
}

// saveTopic adds a topic (ID 0) or changes one, and returns its ID.
func saveTopic(ctx context.Context, q database.Querier, t Topic) (int, error) {
	if t.ID == 0 { // new topic
		err := q.QueryRow(ctx, `INSERT INTO topics (subject_id, name) VALUES ($1, $2) RETURNING id`, t.SubjectID, t.Name).Scan(&t.ID)
		return t.ID, err
	}
	err := q.QueryRow(ctx, `UPDATE topics SET subject_id = $2, name = $3 WHERE id = $1 RETURNING id`, t.ID, t.SubjectID, t.Name).Scan(&t.ID)
	return t.ID, err
}

// deleteRow removes a subject or a topic. The table name comes from our own code,
// never from a user.
func deleteRow(ctx context.Context, q database.Querier, table string, id int) (int64, error) {
	tag, err := q.Exec(ctx, `DELETE FROM `+table+` WHERE id = $1`, id)
	return tag.RowsAffected(), err
}

// ensureTopic returns the topic for a subject and topic name, adding what is missing.
func ensureTopic(ctx context.Context, q database.Querier, subject, topic string) (int, error) {
	info, known := officialSubjects[subject]
	if !known {
		info = subjectInfo{Marks: 10, Order: 99}
	}
	var subjectID, topicID int
	// The harmless update makes PostgreSQL return the ID also when the row exists.
	err := q.QueryRow(ctx, `INSERT INTO subjects (name, name_bn, syllabus_marks, sort_order) VALUES ($1, $2, $3, $4)
		ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, subject, info.Bn, info.Marks, info.Order).Scan(&subjectID)
	if err != nil {
		return 0, err
	}
	err = q.QueryRow(ctx, `INSERT INTO topics (subject_id, name) VALUES ($1, $2)
		ON CONFLICT (subject_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, subjectID, topic).Scan(&topicID)
	return topicID, err
}

// importQuestion adds a question. It returns false when the question exists already.
func importQuestion(ctx context.Context, q database.Querier, topicID int, r Row, ref *string, source string) (bool, error) {
	tag, err := q.Exec(ctx, `INSERT INTO questions (external_ref, topic_id, body, option_a, option_b, option_c, option_d,
			correct_option, explanation, simple_example, language, source)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::question_source) ON CONFLICT DO NOTHING`,
		ref, topicID, r.Body, r.Options[0], r.Options[1], r.Options[2], r.Options[3], r.Correct, r.Explanation, r.SimpleExample,
		Language(r.Body+r.Options[0]), source)
	return tag.RowsAffected() == 1, err
}

const adminQuestionSelect = `SELECT q.id, s.id, s.name, t.id, t.name, q.body, q.option_a, q.option_b, q.option_c, q.option_d,
	q.correct_option, q.explanation, q.simple_example, q.language, q.source::text, q.updated_at
	FROM questions q JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id `

// Filter narrows the admin question list. Zero values mean "any".
type Filter struct {
	Search    string
	SubjectID int
	TopicID   int
	Source    string
}

// listQuestions reads one page of questions. An empty filter value means "all".
func listQuestions(ctx context.Context, q database.Querier, f Filter, p httpx.Page) ([]AdminQuestion, int, error) {
	const where = ` WHERE q.deleted_at IS NULL AND ($1 = '' OR strpos(lower(q.body), lower($1)) > 0)
		AND ($2 = 0 OR s.id = $2) AND ($3 = 0 OR t.id = $3) AND ($4 = '' OR q.source::text = $4)`
	var total int
	err := q.QueryRow(ctx, `SELECT count(*) FROM questions q JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id`+where,
		f.Search, f.SubjectID, f.TopicID, f.Source).Scan(&total)
	if err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, adminQuestionSelect+where+` ORDER BY q.id DESC LIMIT $5 OFFSET $6`,
		f.Search, f.SubjectID, f.TopicID, f.Source, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[AdminQuestion])
	return list, total, err
}

// getQuestion reads one question that is not deleted.
func getQuestion(ctx context.Context, q database.Querier, id int64) (AdminQuestion, error) {
	rows, err := q.Query(ctx, adminQuestionSelect+`WHERE q.id = $1 AND q.deleted_at IS NULL`, id)
	if err != nil {
		return AdminQuestion{}, err
	}
	return pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[AdminQuestion])
}

// saveQuestion adds a question (ID 0) or changes one, and returns its ID.
func saveQuestion(ctx context.Context, q database.Querier, x AdminQuestion) (int64, error) {
	args := []any{x.TopicID, x.Body, x.OptionA, x.OptionB, x.OptionC, x.OptionD, x.Correct, x.Explanation, x.SimpleExample, Language(x.Body + x.OptionA)}
	if x.ID == 0 { // new question
		err := q.QueryRow(ctx, `INSERT INTO questions (topic_id, body, option_a, option_b, option_c, option_d, correct_option, explanation, simple_example, language)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`, args...).Scan(&x.ID)
		return x.ID, err
	}
	err := q.QueryRow(ctx, `UPDATE questions SET topic_id = $1, body = $2, option_a = $3, option_b = $4, option_c = $5, option_d = $6,
			correct_option = $7, explanation = $8, simple_example = $9, language = $10, updated_at = now()
		WHERE id = $11 AND deleted_at IS NULL RETURNING id`, append(args, x.ID)...).Scan(&x.ID)
	if err != nil {
		return 0, err
	}
	// Stored AI explanations describe the old text, so remove them.
	_, err = q.Exec(ctx, `DELETE FROM ai_explanations WHERE question_id = $1`, x.ID)
	return x.ID, err
}

// removeQuestion deletes an unused question for good and hides a used one.
func removeQuestion(ctx context.Context, q database.Querier, id int64) (int64, error) {
	tag, err := q.Exec(ctx, `DELETE FROM questions WHERE id = $1 AND deleted_at IS NULL
		AND NOT EXISTS (SELECT 1 FROM attempt_questions WHERE question_id = $1)`, id)
	if err != nil || tag.RowsAffected() == 1 {
		return tag.RowsAffected(), err
	}
	tag, err = q.Exec(ctx, `UPDATE questions SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL`, id)
	return tag.RowsAffected(), err
}

// insertReport stores a problem. A second report of the same learner replaces the first one.
func insertReport(ctx context.Context, q database.Querier, questionID int64, userID uuid.UUID, reason, note string) error {
	_, err := q.Exec(ctx, `INSERT INTO question_reports (question_id, user_id, reason, note) VALUES ($1, $2, $3, $4)
		ON CONFLICT (question_id, user_id) DO UPDATE SET reason = EXCLUDED.reason, note = EXCLUDED.note, status = 'open', resolved_at = NULL`,
		questionID, userID, reason, note)
	return err
}

// listReports reads one page of reports with this status, the oldest first.
func listReports(ctx context.Context, q database.Querier, status string, p httpx.Page) ([]Report, int, error) {
	var total int
	if err := q.QueryRow(ctx, `SELECT count(*) FROM question_reports WHERE status::text = $1`, status).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := q.Query(ctx, `SELECT r.id, r.question_id, q.body, r.reason, r.note, r.status::text, r.created_at
		FROM question_reports r JOIN questions q ON q.id = r.question_id WHERE r.status::text = $1
		ORDER BY r.created_at LIMIT $2 OFFSET $3`, status, p.Size, p.Offset())
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Report])
	return list, total, err
}

// resolveReport closes a report. Only a new report of the learner opens it again.
func resolveReport(ctx context.Context, q database.Querier, id int64, status string) (int64, error) {
	tag, err := q.Exec(ctx, `UPDATE question_reports SET status = $2::report_status, resolved_at = now() WHERE id = $1`, id, status)
	return tag.RowsAffected(), err
}
