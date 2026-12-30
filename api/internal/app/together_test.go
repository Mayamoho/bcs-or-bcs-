package app

import (
	"fmt"
	"net/url"
	"strings"
	"sync"
	"testing"
)

// This file tests searching, saving, own quizzes, the list of results and challenges.

func TestSearchFindsQuestionsWithMistakes(t *testing.T) {
	c := learner(t)
	find := func(q string) m { return c.want(200, "GET", "/study?size=50&q="+url.QueryEscape(q), nil) }
	for _, q := range []string{"গীতাঞ্জলি", "গিতাঞ্জলি", "গীতাঞ্জলী"} { // one right spelling and two wrong ones
		items := find(q)["items"].([]any)
		if len(items) == 0 || !strings.Contains(items[0].(m)["body"].(string)+items[0].(m)["explanation"].(string), "গীতাঞ্জলি") {
			t.Errorf("%q found %d questions", q, len(items))
		}
	}
	// every question can be found, not only those from past exams
	if n := find("SAARC")["total"].(float64); n == 0 {
		t.Error("a supplied question was not found")
	}
	if n := find("qqqqqqqq")["total"].(float64); n != 0 {
		t.Errorf("nonsense found %v questions", n)
	}
	if n := find(strings.Repeat("ক", 300)); n["total"] != 0.0 {
		t.Error("a very long word must find nothing")
	}
	// a filter keeps the order and leaves out the other subjects
	subject := number(t, `SELECT id FROM subjects WHERE name LIKE 'International%'`)
	for _, x := range c.want(200, "GET", "/study?q=SAARC&subject_id="+itoa(subject), nil)["items"].([]any) {
		if x.(m)["subject_id"] != float64(subject) {
			t.Errorf("another subject: %v", x)
		}
	}
	// a new question can be found at once, a deleted one never again
	admin := staff(t, "admin")
	topic := number(t, `SELECT min(id) FROM topics`)
	id := admin.want(200, "POST", "/admin/questions", m{"topic_id": topic, "body": "What is a zyzzyva?", "option_a": "A beetle", "option_b": "A bird", "option_c": "A fish", "option_d": "A tree", "correct_option": "A", "explanation": "", "simple_example": ""})["id"]
	if find("zyzzyva")["total"] != 1.0 {
		t.Error("the new question was not found")
	}
	admin.want(200, "DELETE", "/admin/questions/"+itoa(int(id.(float64))), nil)
	if find("zyzzyva")["total"] != 0.0 {
		t.Error("the deleted question was found")
	}
}

func TestSearchHidesARunningExam(t *testing.T) {
	c := learner(t)
	exam := c.want(200, "GET", "/attempts/"+c.start("quick_run"), nil)
	for _, q := range exam["questions"].([]any)[:10] {
		q := q.(m)
		for _, x := range c.want(200, "GET", "/study?size=100&q="+url.QueryEscape(q["body"].(string)), nil)["items"].([]any) {
			if x.(m)["question_id"] == q["id"] {
				t.Errorf("the answer of question %v is open during the exam", q["id"])
			}
		}
	}
}

func TestSaveAQuestion(t *testing.T) {
	c := learner(t)
	card := func() m { return c.want(200, "GET", "/study?q=SAARC", nil)["items"].([]any)[0].(m) }
	first := card()
	if first["saved"] != false {
		t.Fatalf("saved = %v", first["saved"])
	}
	path := "/vault/saved/" + itoa(int(first["question_id"].(float64)))
	c.want(200, "PUT", path, nil)
	c.want(200, "PUT", path, nil) // twice is no problem
	if card()["saved"] != true || c.want(200, "GET", "/vault?set=saved", nil)["list"].(m)["total"] != 1.0 {
		t.Error("the question is not in the saved set")
	}
	c.want(200, "DELETE", path, nil)
	if card()["saved"] != false {
		t.Error("the mark is still there")
	}
	c.want(404, "PUT", "/vault/saved/99999999", nil)
	c.want(404, "PUT", "/vault/saved/abc", nil)
}

func TestOwnQuiz(t *testing.T) {
	c := proLearner(t)
	view := func(id string) m { return c.want(200, "GET", "/attempts/"+id, nil) }
	begin := func(status int, body m) string {
		t.Helper()
		body["mode"] = "custom"
		out := c.want(status, "POST", "/attempts", body)
		if status != 201 {
			return ""
		}
		return out["id"].(string)
	}
	end := func(id string) { c.want(200, "POST", "/attempts/"+id+"/submit", m{}) }
	bangla, english := number(t, `SELECT id FROM subjects WHERE name LIKE 'Bangla L%'`), number(t, `SELECT id FROM subjects WHERE name LIKE 'English%'`)

	// two subjects, 30 questions, 20 seconds each
	id := begin(201, m{"subject_ids": []int{bangla, english}, "count": 30, "seconds_each": 20})
	v := view(id)
	if n := len(v["questions"].([]any)); n != 30 {
		t.Errorf("%d questions", n)
	}
	if ms := v["remaining_ms"].(float64); ms > 600_000 || ms < 595_000 {
		t.Errorf("time left %v ms, want 10 minutes", ms)
	}
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id
		WHERE aq.attempt_id = $1 AND t.subject_id <> ALL($2)`, id, []int{bangla, english}); n != 0 {
		t.Errorf("%d questions of other subjects", n)
	}
	if n := number(t, `SELECT count(DISTINCT t.subject_id) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id WHERE aq.attempt_id = $1`, id); n != 2 {
		t.Errorf("%d subjects, want both", n)
	}
	end(id)

	// questions the learner has never met
	id = begin(201, m{"from": "new", "count": 100})
	if n := number(t, `SELECT count(*) FROM attempt_questions a JOIN attempt_questions b ON b.question_id = a.question_id AND b.attempt_id <> a.attempt_id
		JOIN attempts x ON x.id = b.attempt_id AND x.user_id = $2 WHERE a.attempt_id = $1`, id, c.id); n != 0 {
		t.Errorf("%d questions are not new", n)
	}
	end(id)

	// only facts of past exams, with the normal pace of 36 seconds
	id = begin(201, m{"from": "past"})
	if v := view(id); len(v["questions"].([]any)) != 20 || v["remaining_ms"].(float64) < 715_000 {
		t.Errorf("a quiz without numbers: %d questions, %v ms", len(v["questions"].([]any)), v["remaining_ms"])
	}
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id WHERE aq.attempt_id = $1 AND q.bcs_no IS NULL`, id); n != 0 {
		t.Errorf("%d questions are not from a past exam", n)
	}
	end(id)

	// numbers and names outside the rules
	for _, bad := range []m{{"count": 4}, {"count": 101}, {"seconds_each": 5}, {"seconds_each": 500}, {"from": "moon"}, {"subject_ids": []int{99999}}} {
		if got, _ := c.raw("POST", "/attempts", merge(bad, m{"mode": "custom"})); got != 422 {
			t.Errorf("%v: status %d, want 422", bad, got)
		}
	}
	// the exams of the brief keep their own rules
	for _, mode := range []string{"full_mock", "quick_run", "daily_practice", "model_test"} {
		c.want(422, "POST", "/attempts", m{"mode": mode, "count": 5})
		c.want(422, "POST", "/attempts", m{"mode": mode, "seconds_each": 100})
	}
}

// A quiz from the vault is a retry: part of Pro, and it never lifts the average.
func TestOwnQuizFromTheVault(t *testing.T) {
	c := proLearner(t)
	c.take("quick_run", strings.Repeat("w", 40)) // 40 wrong and 10 empty
	id := c.want(201, "POST", "/attempts", m{"mode": "vault_retry", "count": 7, "seconds_each": 60})["id"].(string)
	v := c.want(200, "GET", "/attempts/"+id, nil)
	if n, ms := len(v["questions"].([]any)), v["remaining_ms"].(float64); n != 7 || ms > 420_000 || ms < 415_000 {
		t.Errorf("%d questions, %v ms", n, ms)
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{})
	// the vault can be limited to several subjects
	one := number(t, `SELECT t.subject_id FROM vault_items v JOIN questions q ON q.id = v.question_id JOIN topics t ON t.id = q.topic_id WHERE v.user_id = $1 LIMIT 1`, c.id)
	id = c.want(201, "POST", "/attempts", m{"mode": "vault_retry", "subject_ids": []int{one}, "count": 50})["id"].(string)
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id WHERE aq.attempt_id = $1 AND t.subject_id <> $2`, id, one); n != 0 {
		t.Errorf("%d questions of other subjects", n)
	}
}

func TestOwnQuizLimitsOfFree(t *testing.T) {
	c := learner(t)
	if code := c.code(402, "POST", "/attempts", m{"mode": "custom", "count": 21}); code != "PRO_REQUIRED" {
		t.Errorf("code = %s", code) // otherwise a long quiz would replace the full mock
	}
	for range 3 {
		c.take("custom", "ccc")
	}
	if code := c.code(402, "POST", "/attempts", m{"mode": "custom"}); code != "PLAN_LIMIT" {
		t.Errorf("code = %s", code)
	}
}

func TestResultsCanBeFiltered(t *testing.T) {
	c := learner(t)
	c.take("daily_practice", strings.Repeat("c", 10))
	c.take("daily_practice", "")
	c.take("quick_run", "")
	total := func(query string) float64 { return c.want(200, "GET", "/attempts"+query, nil)["total"].(float64) }
	for query, want := range map[string]float64{"": 3, "?mode=daily_practice": 2, "?mode=quick_run": 1, "?mode=full_mock": 0, "?passed=true": 1, "?passed=false": 2, "?mode=daily_practice&passed=true": 1} {
		if got := total(query); got != want {
			t.Errorf("%q: %v results, want %v", query, got, want)
		}
	}
	c.want(422, "GET", "/attempts?mode=moon", nil)
}

// ------------------------------------------------------------- challenges

func TestChallengeBetweenFriends(t *testing.T) {
	a, b, stranger := learner(t), learner(t), learner(t)
	code := a.want(201, "POST", "/challenges", m{})["code"].(string)
	if len(code) != 8 {
		t.Fatalf("code = %q", code)
	}
	path := "/challenges/" + code

	// a visitor sees who invites, but no question and no email
	status, text := newClient(t).raw("GET", path+"/invite", nil)
	if status != 200 || !strings.Contains(text, `"by":"Test L."`) || strings.Contains(text, "@") || strings.Contains(text, "body") {
		t.Errorf("invitation %d: %s", status, text)
	}

	first := a.want(201, "POST", path+"/start", nil)["id"].(string)
	if again := a.want(200, "POST", path+"/start", nil)["id"]; again != first {
		t.Errorf("a second tap started another exam: %v", again)
	}
	second := b.want(201, "POST", strings.ToLower(path)+"/start", nil)["id"].(string) // small letters are fine

	// the same questions in the same order
	if n := number(t, `SELECT count(*) FROM attempt_questions x JOIN attempt_questions y ON y.position = x.position AND y.question_id = x.question_id WHERE x.attempt_id = $1 AND y.attempt_id = $2`, first, second); n != 10 {
		t.Errorf("%d of 10 questions are the same", n)
	}

	a.want(200, "POST", "/attempts/"+first+"/submit", m{"changes": a.answer(first, "ccccccccww")}) // 8 - 1 = 7
	board := b.want(200, "GET", path, nil)
	if text := toJSON(board); board["finished"] != false || board["is_mine"] != false || strings.Contains(text, `"points":7`) {
		t.Errorf("scores must stay secret until the own exam is over: %s", text)
	}
	b.want(200, "POST", "/attempts/"+second+"/submit", m{"changes": b.answer(second, "cccccccccc")}) // 10
	board = a.want(200, "GET", path, nil)
	if board["is_mine"] != true {
		t.Error("the board does not know its maker")
	}
	rows := board["rows"].([]any)
	if len(rows) != 2 || rows[0].(m)["points"] != 10.0 || rows[1].(m)["points"] != 7.0 || rows[1].(m)["is_me"] != true || rows[0].(m)["rank"] != 1.0 || rows[1].(m)["rank"] != 2.0 {
		t.Errorf("players = %v", rows)
	}
	if strings.Contains(toJSON(board), b.id) || strings.Contains(toJSON(board), "@") {
		t.Error("the board shows an ID or an email")
	}
	// one try for everybody
	if again := a.want(200, "POST", path+"/start", nil)["id"]; again != first {
		t.Errorf("a second try: %v", again)
	}
	if n := number(t, `SELECT count(*) FROM attempts WHERE user_id = $1 AND mode = 'challenge'`, a.id); n != 1 {
		t.Errorf("%d exams", n)
	}
	// the lists of both, and nothing for a stranger
	if mine := a.want(200, "GET", "/challenges", nil)["items"].([]any); len(mine) != 1 || mine[0].(m)["players"] != 2.0 || mine[0].(m)["code"] != code || mine[0].(m)["attempt_id"] != first {
		t.Errorf("my challenges = %v", mine)
	}
	if theirs := b.want(200, "GET", "/challenges", nil)["items"].([]any); len(theirs) != 1 {
		t.Errorf("challenges of the friend = %v", theirs)
	}
	if none := stranger.want(200, "GET", "/challenges", nil)["items"].([]any); len(none) != 0 {
		t.Errorf("challenges of a stranger = %v", none)
	}
	a.want(404, "GET", "/challenges/ZZZZZZZZ", nil)
	a.want(404, "GET", "/challenges/short/invite", nil)
}

func TestChallengeRules(t *testing.T) {
	a, b := learner(t), learner(t)
	subject := number(t, `SELECT id FROM subjects WHERE name LIKE 'English%'`)
	made := a.want(201, "POST", "/challenges", m{"subject_id": subject})
	path := "/challenges/" + made["code"].(string)
	id := a.want(201, "POST", path+"/start", nil)["id"].(string)
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id JOIN topics t ON t.id = q.topic_id WHERE aq.attempt_id = $1 AND t.subject_id = $2`, id, subject); n != 10 {
		t.Errorf("%d of 10 questions are from the subject", n)
	}
	// one at a time
	other := "/challenges/" + a.want(201, "POST", "/challenges", m{})["code"].(string)
	if code := a.code(409, "POST", other+"/start", nil); code != "EXAM_RUNNING" {
		t.Errorf("code = %s", code)
	}
	a.want(422, "POST", "/challenges", m{"subject_id": 99999})
	a.want(422, "POST", "/attempts", m{"mode": "challenge"}) // only with an invitation

	// it closes after a week; whoever has played still sees the board
	sql(t, `UPDATE challenges SET closes_at = now() - interval '1 minute' WHERE code = $1`, made["code"])
	if code := b.code(409, "POST", path+"/start", nil); code != "CHALLENGE_CLOSED" {
		t.Errorf("code = %s", code)
	}
	if newClient(t).want(200, "GET", path+"/invite", nil)["open"] != false {
		t.Error("the invitation is still open")
	}
	a.want(200, "POST", "/attempts/"+id+"/submit", m{})
	if len(a.want(200, "GET", path, nil)["rows"].([]any)) != 1 {
		t.Error("the board is gone")
	}

	// Free: five challenges a day, and nobody can fill the table with invitations
	sql(t, `DELETE FROM attempts WHERE user_id = $1`, b.id)
	for range 5 {
		p := "/challenges/" + a.want(201, "POST", "/challenges", m{})["code"].(string)
		x := b.want(201, "POST", p+"/start", nil)["id"].(string)
		b.want(200, "POST", "/attempts/"+x+"/submit", m{})
	}
	if code := b.code(402, "POST", other+"/start", nil); code != "PLAN_LIMIT" {
		t.Errorf("code = %s", code)
	}
	sql(t, `INSERT INTO challenges (code, created_by, question_ids, closes_at) SELECT translate(upper(substr(md5(n::text), 1, 8)), '01', 'XY'), $1, '{1}', now() + interval '1 day' FROM generate_series(1, 20) n`, a.id)
	if code := a.code(429, "POST", "/challenges", m{}); code != "DAILY_LIMIT" {
		t.Errorf("code = %s", code)
	}
}

// Two taps at the same moment must not create two exams or two places on the board.
func TestParallelChallengeStarts(t *testing.T) {
	c := learner(t)
	path := "/challenges/" + c.want(201, "POST", "/challenges", m{})["code"].(string) + "/start"
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			if status, text := c.raw("POST", path, nil); status > 201 {
				t.Errorf("status %d: %s", status, text)
			}
		})
	}
	wg.Wait()
	if n := number(t, `SELECT count(*) FROM challenge_players WHERE user_id = $1`, c.id); n != 1 {
		t.Errorf("%d places", n)
	}
	if n := number(t, `SELECT count(*) FROM attempts WHERE user_id = $1`, c.id); n != 1 {
		t.Errorf("%d exams", n)
	}
}

// The shared logins carry the names that the reviewers see.
func TestNamesOfTheSharedAccounts(t *testing.T) {
	for login, name := range map[string]string{"free": "Abu", "pro": "Kawser", "admin": "Demo Admin"} {
		if got := staff(t, login).want(200, "GET", "/me", nil)["name"]; got != name {
			t.Errorf("%s is called %v, want %s", login, got, name)
		}
	}
}

// A question that nobody has ever answered can be deleted for good, also when it waits in a challenge.
func TestChallengeSurvivesADeletedQuestion(t *testing.T) {
	c := learner(t)
	code := c.want(201, "POST", "/challenges", m{})["code"]
	sql(t, `UPDATE challenges SET question_ids = question_ids[1:9] || 99999999::bigint WHERE code = $1`, code)
	id := c.want(201, "POST", "/challenges/"+code.(string)+"/start", nil)["id"].(string)
	if n := len(c.want(200, "GET", "/attempts/"+id, nil)["questions"].([]any)); n != 9 {
		t.Errorf("%d questions, want the 9 that are left", n)
	}
}

func TestFlexibleStudySets(t *testing.T) {
	c := proLearner(t)
	topic := number(t, "SELECT topic_id FROM questions WHERE deleted_at IS NULL GROUP BY topic_id HAVING count(*) >= 7 LIMIT 1")
	sub := number(t, "SELECT subject_id FROM topics WHERE id=$1", topic)
	for _, bad := range []m{{"count": 101}, {"count": -1}, {"topic_ids": []int{topic}}, {"subject_id": sub, "topic_ids": []int{-1}}} {
		c.want(422, "POST", "/challenges", bad)
	}
	code := c.want(201, "POST", "/challenges", m{"count": 7, "subject_id": sub, "topic_ids": []int{topic}})["code"].(string)
	path := "/challenges/" + code
	invite := c.want(200, "GET", path+"/invite", nil)
	if invite["questions"] != 7.0 || invite["seconds"] != 252.0 || invite["topics"] == "" {
		t.Fatalf("bad invite: %v", invite)
	}
	id := c.want(201, "POST", path+"/start", nil)["id"].(string)
	if number(t, "SELECT count(*) FROM attempt_questions a JOIN questions q ON q.id=a.question_id WHERE a.attempt_id=$1 AND q.topic_id=$2", id, topic) != 7 {
		t.Fatal("wrong topics")
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{})
	for _, mode := range []string{"past_bcs", "vault_retry"} {
		c.want(422, "POST", "/attempts", m{"mode": mode, "count": 201})
		id := c.want(201, "POST", "/attempts", m{"mode": mode, "count": 3})["id"].(string)
		if len(c.want(200, "GET", "/attempts/"+id, nil)["questions"].([]any)) != 3 {
			t.Fatal(mode)
		}
	}
}

func TestUntimedStudyCalendar(t *testing.T) {
	c := learner(t)
	path := fmt.Sprintf("/study/%d/read", number(t, "SELECT min(id) FROM questions WHERE deleted_at IS NULL"))
	for range 2 {
		if status, body := c.raw("PUT", path, nil); status != 204 {
			t.Fatalf("read: %d %s", status, body)
		}
	}
	o := c.want(200, "GET", "/analytics/overview", nil)
	days := o["days"].([]any)
	if o["exams"] != 0.0 || len(days) != 1 || days[0].(m)["reads"] != 1.0 {
		t.Fatalf("unexpected activity %v", o)
	}
	if fmt.Sprint(learner(t).want(200, "GET", "/analytics/overview", nil)["days"]) != "[]" {
		t.Fatal("reading history leaked")
	}
	if c.want(200, "GET", "/streak", nil)["today"] != false {
		t.Fatal("one read should not earn a streak")
	}
	sql(t, `INSERT INTO study_reads (user_id, studied_on, question_id)
	SELECT $1, (now() AT TIME ZONE 'Asia/Dhaka')::date, id FROM questions WHERE deleted_at IS NULL ORDER BY id LIMIT 10 ON CONFLICT DO NOTHING`, c.id)
	if c.want(200, "GET", "/streak", nil)["today"] != true {
		t.Fatal("ten reads should earn a streak")
	}
}
