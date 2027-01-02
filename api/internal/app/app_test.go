package app

import (
	"context"
	"fmt"
	"io"
	"maps"
	"math"
	"net/http"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
	"github.com/Mayamoho/bcs-or-bcs-/api/migrations"
)

// resetLimits forgets the login counter of the demo accounts, because many tests use them.
func resetLimits() {
	for _, name := range []string{"admin", "free", "pro", "editor"} {
		testStore.Delete(context.Background(), "rl:login:"+name+"@bcs.test")
	}
}

var testStore cache.Store

// ------------------------------------------------------------- accounts

func TestAccountLifecycle(t *testing.T) {
	c := newClient(t)
	form := m{"name": "কাওসার আহমেদ", "email": "  Mixed.Case@Example.com ", "password": "Secret123", "target_bcs": 51}
	user := c.want(201, "POST", "/auth/register", form)
	if user["email"] != "mixed.case@example.com" || user["role"] != "learner" || user["name"] != "কাওসার আহমেদ" {
		t.Errorf("user = %v", user)
	}
	if _, leaked := user["password_hash"]; leaked {
		t.Error("the password hash must never be sent")
	}
	if code := newClient(t).code(409, "POST", "/auth/register", form); code != "EMAIL_TAKEN" {
		t.Errorf("code = %s", code)
	}
	form["role"] = "admin" // an attacker adds a field
	form["email"] = "evil@example.com"
	newClient(t).want(400, "POST", "/auth/register", form)
	bad := newClient(t).want(422, "POST", "/auth/register", m{"name": "x", "email": "nope", "password": "short"})
	if fields := bad["error"].(m)["fields"].(m); len(fields) != 3 {
		t.Errorf("every wrong field must be named, got %v", fields)
	}

	profile := c.want(200, "PATCH", "/me", m{"name": "New Name", "target_bcs": 53})
	if profile["name"] != "New Name" || profile["target_bcs"] != 53.0 {
		t.Errorf("profile = %v", profile)
	}
	// A new password ends the sessions of other devices and keeps this one.
	other := newClient(t)
	other.want(200, "POST", "/auth/login", m{"email": "mixed.case@example.com", "password": "Secret123"})
	c.want(422, "POST", "/me/password", m{"current_password": "wrong", "new_password": "Better456"})
	c.want(200, "POST", "/me/password", m{"current_password": "Secret123", "new_password": "Better456"})
	c.want(200, "GET", "/me", nil)
	c.want(200, "POST", "/auth/refresh", nil)
	other.want(401, "GET", "/me", nil) // at once, not when the access token expires
	other.want(401, "POST", "/auth/refresh", nil)
	other.want(200, "POST", "/auth/login", m{"email": "mixed.case@example.com", "password": "Better456"})
	other.want(200, "GET", "/me", nil)
	c.want(200, "POST", "/auth/logout", nil)
	c.want(401, "GET", "/me", nil)
}

func TestLoginGivesNothingAway(t *testing.T) {
	c := learner(t)
	email := c.want(200, "GET", "/me", nil)["email"].(string)
	_, wrongPassword := newClient(t).raw("POST", "/auth/login", m{"email": email, "password": "Wrong1234"})
	_, unknownEmail := newClient(t).raw("POST", "/auth/login", m{"email": "nobody@example.com", "password": "Wrong1234"})
	message := func(s string) string { return strings.Split(s, `"request_id"`)[0] }
	if message(wrongPassword) != message(unknownEmail) {
		t.Errorf("answers differ: %s / %s", wrongPassword, unknownEmail)
	}
	attacker := newClient(t)
	for range 9 { // one try was already used above
		attacker.want(401, "POST", "/auth/login", m{"email": email, "password": "Wrong1234"})
	}
	if code := attacker.code(429, "POST", "/auth/login", m{"email": email, "password": "Secret123"}); code != "RATE_LIMITED" {
		t.Errorf("code = %s", code)
	}
}

func TestCorrectPasswordResetsTheLimit(t *testing.T) {
	c := learner(t)
	email := c.want(200, "GET", "/me", nil)["email"].(string)
	for range 12 { // more often than the limit for wrong passwords
		newClient(t).want(200, "POST", "/auth/login", m{"email": email, "password": "Secret123"})
	}
}

func TestRefreshTokenTheft(t *testing.T) {
	c := learner(t)
	base, _ := http.NewRequest("GET", srv.URL+"/api/v1/auth/refresh", nil)
	old := c.c.Jar.Cookies(base.URL) // the thief copies the cookies
	c.want(200, "POST", "/auth/refresh", nil)

	thief := newClient(t)
	thief.c.Jar.SetCookies(base.URL, old)
	thief.want(200, "POST", "/auth/refresh", nil) // within the grace period this could be a second tab

	sql(t, `UPDATE refresh_tokens SET used_at = used_at - interval '1 minute' WHERE user_id = $1 AND used_at IS NOT NULL`, c.id)
	late := newClient(t)
	late.c.Jar.SetCookies(base.URL, old)
	late.want(401, "POST", "/auth/refresh", nil) // now it is theft
	c.want(401, "POST", "/auth/refresh", nil)    // and the whole login has ended
}

func TestCookiesAreProtected(t *testing.T) {
	c := newClient(t)
	req, _ := http.NewRequest("POST", srv.URL+"/api/v1/auth/login", strings.NewReader(`{"email":"free@bcs.test","password":"`+demoPassword+`"}`))
	resetLimits()
	res, err := c.c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if len(res.Cookies()) != 2 {
		t.Fatalf("cookies = %v", res.Cookies())
	}
	for _, k := range res.Cookies() {
		if !k.HttpOnly || k.SameSite != http.SameSiteLaxMode {
			t.Errorf("cookie %s is not protected", k.Name)
		}
	}
}

// ------------------------------------------------------------- permissions

// Every route is checked, including routes added in the future.
func TestEveryRouteChecksPermissions(t *testing.T) {
	visitor, free, admin := newClient(t), learner(t), staff(t, "admin")
	editor := learner(t)
	admin.want(200, "PATCH", "/admin/users/"+editor.id, m{"role": "editor", "status": "active"})
	public := map[string]bool{"/auth/register": true, "/auth/login": true, "/auth/refresh": true, "/auth/logout": true, "/plans": true, "/exam-rules": true, "/quick-rules": true, "/demo/questions": true, "/demo/check": true, "/challenges/{code}/invite": true}
	checked := 0
	err := chi.Walk(theApp.Handler.(chi.Router), func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		path, isAPI := strings.CutPrefix(route, "/api/v1")
		if !isAPI || public[path] {
			return nil
		}
		checked++
		path = strings.NewReplacer("{id}", "0", "{code}", "x", "{key}", "x", "{mode}", "x").Replace(path)
		if status, _ := visitor.raw(method, path, nil); status != 401 {
			t.Errorf("%s %s: visitor got %d", method, route, status)
		}
		if strings.HasPrefix(path, "/admin/") {
			if status, _ := free.raw(method, path, nil); status != 403 {
				t.Errorf("%s %s: learner got %d", method, route, status)
			}
			content := false
			for _, part := range []string{"questions", "subjects", "topics", "reports"} {
				content = content || strings.HasPrefix(path, "/admin/"+part)
			}
			if status, _ := editor.raw(method, path, nil); (status == 403) == content {
				t.Errorf("%s %s: editor got %d, content route: %v", method, route, status, content)
			}
		}
		return nil
	})
	if err != nil || checked < 40 {
		t.Errorf("checked %d routes, error %v", checked, err)
	}
}

func TestSuspendedAndDemotedUsersLoseAccess(t *testing.T) {
	admin, c := staff(t, "admin"), learner(t)
	admin.want(200, "PATCH", "/admin/users/"+c.id, m{"role": "admin", "status": "active"})
	c.want(200, "GET", "/admin/dashboard", nil) // the role is read from the database, not from the old token
	admin.want(200, "PATCH", "/admin/users/"+c.id, m{"role": "learner", "status": "active"})
	c.want(403, "GET", "/admin/dashboard", nil)
	admin.want(200, "PATCH", "/admin/users/"+c.id, m{"role": "learner", "status": "suspended"})
	c.want(401, "GET", "/me", nil)
	c.want(401, "POST", "/auth/refresh", nil)
	if code := admin.code(409, "PATCH", "/admin/users/"+admin.id, m{"role": "learner", "status": "active"}); code != "SELF_LOCKOUT" {
		t.Errorf("code = %s", code)
	}
}

// The accounts of the seed command never used the sign-up form, but they are learners too.
// Without them the dashboard would show more finished exams than sign-ups.
func TestFunnelStartsWithEveryLearner(t *testing.T) {
	learner(t)
	testStore.Delete(context.Background(), "admin:dashboard") // another test may have filled this short cache
	first := staff(t, "admin").want(200, "GET", "/admin/dashboard", nil)["funnel"].([]any)[0].(m)
	learners := number(t, `SELECT count(*) FROM users WHERE role = 'learner'`)
	if first["name"] != "signed_up" || first["users"] != float64(learners) {
		t.Errorf("first step = %v, want %d learners", first, learners)
	}
}

// Friends and reviewers use the same three logins. Nobody may lock the others out.
func TestSharedAccountsCannotBeTakenOver(t *testing.T) {
	free, admin := staff(t, "free"), staff(t, "admin")
	free.want(403, "POST", "/me/password", m{"current_password": demoPassword, "new_password": "Taken0ver!"})
	admin.want(403, "PATCH", "/admin/users/"+free.id, m{"role": "learner", "status": "suspended"})
	admin.want(403, "PATCH", "/admin/users/"+free.id, m{"role": "editor", "status": "active"})
}

// Whatever happened to the shared accounts, the next start of the server repairs them.
func TestSeedRepairsSharedAccounts(t *testing.T) {
	admin, pro, other := staff(t, "admin"), staff(t, "pro"), learner(t)
	sql(t, `UPDATE users SET name = 'Hacked', role = 'editor', status = 'suspended',
		password_hash = (SELECT password_hash FROM users WHERE id = $2) WHERE id = $1`, pro.id, other.id)
	admin.want(200, "POST", "/admin/users/"+pro.id+"/grant", m{"days": 0}) // Pro is gone too
	if err := theApp.Seed(context.Background(), testConfig()); err != nil {
		t.Fatal(err)
	}
	pro = staff(t, "pro") // the login works again
	me := pro.want(200, "GET", "/me", nil)
	if me["name"] != "Kawser" || me["role"] != "learner" || pro.want(200, "GET", "/subscription", nil)["is_pro"] != true {
		t.Errorf("after the repair: %v", me)
	}
}

// ------------------------------------------------------------- visitors

func TestVisitorsCanTryQuestions(t *testing.T) {
	visitor := newClient(t)
	_, text := visitor.raw("GET", "/demo/questions", nil)
	for _, secret := range []string{"correct_option", "explanation", "simple_example"} {
		if strings.Contains(text, secret) {
			t.Errorf("the questions must not contain %q", secret)
		}
	}
	questions := visitor.want(200, "GET", "/demo/questions", nil)["questions"].([]any)
	subjects, ids := map[any]bool{}, []int64{}
	for _, q := range questions {
		subjects[q.(m)["subject"]] = true
		ids = append(ids, int64(q.(m)["id"].(float64)))
	}
	if len(questions) != 10 || len(subjects) != 10 {
		t.Errorf("%d questions from %d subjects, want one from each of the ten", len(questions), len(subjects))
	}
	if n := number(t, `SELECT count(*) FROM questions WHERE id = ANY($1) AND source = 'official'`, ids); n != 10 {
		t.Errorf("%d of 10 questions are from the supplied dataset", n)
	}
	if _, again := visitor.raw("GET", "/demo/questions", nil); again == text {
		t.Error("the questions must change with every visit")
	}

	// One right, one wrong, one empty: 1 - 0.5 = 0.5 marks.
	var right string
	if err := db.QueryRow(context.Background(), `SELECT correct_option FROM questions WHERE id = $1`, ids[0]).Scan(&right); err != nil {
		t.Fatal(err)
	}
	var second string
	if err := db.QueryRow(context.Background(), `SELECT correct_option FROM questions WHERE id = $1`, ids[1]).Scan(&second); err != nil {
		t.Fatal(err)
	}
	wrong := map[bool]string{true: "B", false: "A"}[second == "A"]
	r := visitor.want(200, "POST", "/demo/check", m{"answers": []m{{"id": ids[0], "selected_option": right}, {"id": ids[1], "selected_option": wrong}, {"id": ids[2], "selected_option": nil}}})
	first := r["items"].([]any)[0].(m)
	if r["score"] != 0.5 || r["correct"] != 1.0 || r["wrong"] != 1.0 || r["skipped"] != 1.0 || first["correct_option"] != right || first["explanation"] == "" || first["simple_example"] == "" {
		t.Errorf("result = %v", r)
	}

	// Only the supplied questions are open to visitors, so the real bank stays closed.
	closed := number(t, `SELECT min(id)::int FROM questions WHERE source = 'past'`)
	visitor.want(404, "POST", "/demo/check", m{"answers": []m{{"id": closed, "selected_option": "A"}}})
	visitor.want(422, "POST", "/demo/check", m{"answers": []m{}})
	visitor.want(422, "POST", "/demo/check", m{"answers": []m{{"id": ids[0], "selected_option": "Z"}}})
}

// ------------------------------------------------------------- exams

func TestExamHidesTheAnswers(t *testing.T) {
	c := learner(t)
	id := c.start("quick_run")
	_, text := c.raw("GET", "/attempts/"+id, nil)
	for _, secret := range []string{"correct_option", "explanation", "simple_example", "is_correct"} {
		if strings.Contains(text, secret) {
			t.Errorf("a running exam must not contain %q", secret)
		}
	}
	exam := c.want(200, "GET", "/attempts/"+id, nil)
	if n := len(exam["questions"].([]any)); n != 50 {
		t.Errorf("a Quick Commute Run has %d questions", n)
	}
	if ms := exam["remaining_ms"].(float64); ms < 1795000 || ms > 1800000 {
		t.Errorf("remaining time = %v ms, want about 30 minutes", ms)
	}
	c.want(404, "GET", "/attempts/"+id+"/result", nil) // no result before the end
	stranger := learner(t)
	stranger.want(404, "GET", "/attempts/"+id, nil)
	stranger.want(404, "PATCH", "/attempts/"+id+"/answers", m{"changes": []m{}})
	stranger.want(404, "POST", "/attempts/"+id+"/submit", m{"changes": []m{}})
}

func TestMarkingMatchesTheBrief(t *testing.T) {
	c := learner(t)
	r := c.take("quick_run", strings.Repeat("c", 36)+strings.Repeat("w", 9)) // 5 stay empty
	s := r["summary"].(m)
	if s["score"] != 31.5 || s["percentage"] != 63.0 || s["passed"] != true || s["correct"] != 36.0 || s["wrong"] != 9.0 || s["skipped"] != 5.0 {
		t.Errorf("summary = %v", s)
	}
	if r["topics"] != nil || r["guess"] != nil {
		t.Error("topic breakdown and Guess Coach belong to Pro")
	}
	if len(r["subjects"].([]any)) != 10 || len(r["review"].([]any)) != 50 {
		t.Error("subject scores and the answer review belong to every plan")
	}
	vault := c.want(200, "GET", "/vault", nil)
	if vault["active"] != 14.0 { // 9 wrong + 5 skipped
		t.Errorf("vault has %v questions, want 14", vault["active"])
	}
}

func TestAnswersCanChangeAndNewestWins(t *testing.T) {
	c := learner(t)
	id := c.start("daily_practice")
	change := func(option any, seq int) m {
		return m{"changes": []m{{"position": 1, "selected_option": option, "is_marked": true, "is_guess": false, "client_seq": seq}}}
	}
	selected := func() any {
		return c.want(200, "GET", "/attempts/"+id, nil)["questions"].([]any)[0].(m)["selected_option"]
	}
	c.want(200, "PATCH", "/attempts/"+id+"/answers", change("A", 10))
	c.want(200, "PATCH", "/attempts/"+id+"/answers", change("B", 20))
	c.want(200, "PATCH", "/attempts/"+id+"/answers", change("C", 15)) // an old message arrives late
	if got := selected(); got != "B" {
		t.Errorf("selected = %v, want the newest answer B", got)
	}
	c.want(200, "PATCH", "/attempts/"+id+"/answers", change(nil, 30))
	if got := selected(); got != nil {
		t.Errorf("selected = %v, want a cleared answer", got)
	}
	if seq := c.want(200, "GET", "/attempts/"+id, nil)["last_seq"]; seq != 30.0 {
		t.Errorf("last_seq = %v", seq)
	}
	c.want(422, "PATCH", "/attempts/"+id+"/answers", change("E", 40))
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": []m{}})
	if code := c.code(409, "PATCH", "/attempts/"+id+"/answers", change("A", 50)); code != "EXAM_OVER" {
		t.Errorf("code = %s", code)
	}
}

func TestParallelStartsCreateOneExam(t *testing.T) {
	c := learner(t)
	var wait sync.WaitGroup
	ids := make([]string, 12)
	for i := range ids {
		wait.Go(func() {
			status, text := c.raw("POST", "/attempts", m{"mode": "quick_run"})
			if status != 200 && status != 201 {
				t.Errorf("status %d: %s", status, text)
			}
			ids[i] = strings.Split(strings.Split(text, `"id":"`)[1], `"`)[0]
		})
	}
	wait.Wait()
	for _, id := range ids {
		if id != ids[0] {
			t.Errorf("different exams: %s and %s", id, ids[0])
		}
	}
	if n := number(t, `SELECT count(*) FROM attempts WHERE user_id = $1`, c.id); n != 1 {
		t.Errorf("%d exams were created", n)
	}
}

func TestParallelSubmitsCountOnce(t *testing.T) {
	c := learner(t)
	id := c.start("daily_practice")
	changes := c.answer(id, "wwwwwwwwww")
	var wait sync.WaitGroup
	for range 10 {
		wait.Go(func() {
			if status, text := c.raw("POST", "/attempts/"+id+"/submit", m{"changes": changes}); status != 200 {
				t.Errorf("status %d: %s", status, text)
			}
		})
	}
	wait.Wait()
	if n := number(t, `SELECT max(wrong_count) FROM vault_items WHERE user_id = $1`, c.id); n != 1 {
		t.Errorf("the vault counted the exam %d times", n)
	}
}

func TestFreeLimits(t *testing.T) {
	c := learner(t)
	// Everybody can read the limits, and they are the ones that count.
	free := map[string]any{}
	for _, rule := range newClient(t).want(200, "GET", "/exam-rules", nil)["items"].([]any) {
		free[rule.(m)["mode"].(string)] = rule.(m)["free_daily_limit"]
	}
	want := map[string]any{"full_mock": 1.0, "quick_run": 3.0, "daily_practice": 5.0, "past_bcs": 5.0, "vault_retry": 0.0, "custom": 3.0, "challenge": 5.0, "model_test": 0.0}
	if !maps.Equal(free, want) {
		t.Fatalf("limits = %v, want %v", free, want)
	}
	delete(want, "challenge") // it needs an invitation, see TestChallengeRules
	for mode, times := range want {
		for range int(times.(float64)) {
			c.take(mode, "")
		}
	}
	for mode, code := range map[string]string{"quick_run": "PLAN_LIMIT", "daily_practice": "PLAN_LIMIT", "full_mock": "PLAN_LIMIT", "past_bcs": "PLAN_LIMIT", "vault_retry": "PRO_REQUIRED", "model_test": "PRO_REQUIRED"} {
		if got := c.code(402, "POST", "/attempts", m{"mode": mode}); got != code {
			t.Errorf("%s: code %s, want %s", mode, got, code)
		}
	}
	// Yesterday's exams do not count today.
	sql(t, `UPDATE attempts SET started_at = started_at - interval '1 day' WHERE user_id = $1`, c.id)
	c.start("quick_run")
	c.want(422, "POST", "/attempts", m{"mode": "unknown"})
}

func TestFullMockFollowsTheSyllabus(t *testing.T) {
	c := proLearner(t)
	id := c.start("full_mock")
	exam := c.want(200, "GET", "/attempts/"+id, nil)
	if n := len(exam["questions"].([]any)); n != 100 {
		t.Fatalf("a full mock has %d questions", n)
	}
	if ms := exam["remaining_ms"].(float64); ms < 3595000 || ms > 3600000 {
		t.Errorf("remaining = %v ms, want about 60 minutes", ms)
	}
	wrong := number(t, `SELECT count(*) FROM (SELECT s.syllabus_marks AS m, count(*) AS n FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id
		JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id WHERE aq.attempt_id = $1 GROUP BY s.id) x WHERE abs(n - m / 2.0) > 1`, id)
	if wrong != 0 {
		t.Errorf("%d subjects are far from their syllabus share", wrong)
	}
	if n := number(t, `SELECT count(DISTINCT question_id) FROM attempt_questions WHERE attempt_id = $1`, id); n != 100 {
		t.Errorf("only %d different questions", n)
	}
}

func TestOneSubjectPractice(t *testing.T) {
	c := learner(t)
	subject := c.want(200, "GET", "/subjects", nil)["items"].([]any)[7].(m)
	id := c.want(201, "POST", "/attempts", m{"mode": "daily_practice", "subject_id": subject["id"]})["id"].(string)
	for _, q := range c.want(200, "GET", "/attempts/"+id, nil)["questions"].([]any) {
		if q.(m)["subject"] != subject["name"] {
			t.Errorf("question from %v", q.(m)["subject"])
		}
	}
	c.want(422, "POST", "/attempts", m{"mode": "quick_run", "subject_id": subject["id"]})
	// One topic: its questions, filled up with the same subject.
	topic := subject["topics"].([]any)[0].(m)
	other := learner(t)
	id = other.want(201, "POST", "/attempts", m{"mode": "daily_practice", "topic_id": topic["id"]})["id"].(string)
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id WHERE aq.attempt_id = $1 AND q.topic_id = $2`, id, topic["id"]); float64(n) != min(topic["questions"].(float64), 10) {
		t.Errorf("%d questions of the topic, which has %v", n, topic["questions"])
	}
	learner(t).want(409, "POST", "/attempts", m{"mode": "daily_practice", "topic_id": 99999})
	learner(t).want(409, "POST", "/attempts", m{"mode": "daily_practice", "subject_id": 99999})
}

// expire moves the end of an exam into the past.
func expire(t *testing.T, id, ago string) {
	t.Helper()
	sql(t, `UPDATE attempts SET started_at = now() - interval '1 hour', expires_at = now() - $2::interval WHERE id = $1`, id, ago)
}

func TestLateAnswersAndExpiry(t *testing.T) {
	c := learner(t)
	id := c.start("daily_practice")
	answers := c.answer(id, "cccc")
	expire(t, id, "2 seconds") // inside the grace period
	c.want(200, "PATCH", "/attempts/"+id+"/answers", m{"changes": answers[:2]})
	expire(t, id, "30 seconds") // outside
	c.want(409, "PATCH", "/attempts/"+id+"/answers", m{"changes": answers[2:]})
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": answers[2:]}) // ends the exam but ignores late answers
	s := c.want(200, "GET", "/attempts/"+id+"/result", nil)["summary"].(m)
	if s["correct"] != 2.0 || s["status"] != "auto_submitted" {
		t.Errorf("summary = %v", s)
	}
}

func TestReadingAnExpiredExamClosesIt(t *testing.T) {
	c := learner(t)
	first := c.start("daily_practice")
	expire(t, first, "1 minute")
	if status := c.want(200, "GET", "/attempts/"+first, nil)["status"]; status != "auto_submitted" {
		t.Errorf("status = %v", status)
	}
	second := c.start("daily_practice")
	expire(t, second, "1 minute")
	if total := c.want(200, "GET", "/attempts", nil)["total"]; total != 2.0 {
		t.Errorf("history shows %v exams, want 2", total)
	}
}

func TestSweeperClosesForgottenExams(t *testing.T) {
	c := learner(t)
	id := c.start("daily_practice")
	expire(t, id, "1 minute")
	theApp.Sweeper.Notify(-10 * time.Second) // as if this exam had just ended
	for range 60 {
		if number(t, `SELECT count(*) FROM attempts WHERE id = $1 AND status = 'auto_submitted'`, id) == 1 {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Error("the sweeper did not close the exam")
}

// ------------------------------------------------------------- vault

func TestVaultMastery(t *testing.T) {
	c := proLearner(t)
	c.take("daily_practice", "wwwccccccc") // three mistakes
	retry := func(pattern string) (active, mastered any) {
		t.Helper()
		id := c.start("vault_retry")
		c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": c.answer(id, pattern)})
		v := c.want(200, "GET", "/vault", nil)
		return v["active"], v["mastered"]
	}
	if a, d := retry("ccc"); a != 3.0 || d != 0.0 {
		t.Errorf("after one correct answer: %v active, %v mastered", a, d)
	}
	if a, d := retry("ccw"); a != 1.0 || d != 2.0 {
		t.Errorf("after two correct answers: %v active, %v mastered", a, d)
	}
	if streak := number(t, `SELECT correct_streak FROM vault_items WHERE user_id = $1 AND status = 'active'`, c.id); streak != 0 {
		t.Errorf("a mistake must reset the streak, got %d", streak)
	}
	retry("c")
	if a, d := retry("c"); a != 0.0 || d != 3.0 {
		t.Errorf("at the end: %v active, %v mastered", a, d)
	}
	if code := c.code(409, "POST", "/attempts", m{"mode": "vault_retry"}); code != "VAULT_EMPTY" {
		t.Errorf("code = %s", code)
	}
	// A mastered question comes back when it is missed again.
	sql(t, `UPDATE vault_items SET status = 'active', mastered_at = NULL, correct_streak = 1 WHERE user_id = $1`, c.id)
	if a, _ := retry("www"); a != 3.0 {
		t.Errorf("%v active after new mistakes", a)
	}
}

func TestVaultShelves(t *testing.T) {
	c := proLearner(t)
	id := c.start("daily_practice")
	changes := c.answer(id, "wwc") // two wrong, one right, seven left empty
	changes[0]["is_marked"], changes[2]["is_marked"] = true, true
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": changes})

	shelves := c.want(200, "GET", "/vault/shelves", nil)
	if shelves["active"] != 9.0 || shelves["wrong"] != 2.0 || shelves["skipped"] != 7.0 || shelves["saved"] != 2.0 {
		t.Errorf("shelves = %.300v", shelves)
	}
	if sets := shelves["sets"].(m); sets["skipped"] != 7.0 || sets["saved"] != 2.0 || sets["stubborn"] != nil {
		t.Errorf("sets = %v", sets)
	}
	// The topics of a subject add up to the subject, and the subjects to the vault.
	total := 0.0
	var topic m
	for _, s := range shelves["subjects"].([]any) {
		sum := 0.0
		for _, x := range s.(m)["topics"].([]any) {
			sum += x.(m)["active"].(float64)
			if topic == nil && x.(m)["active"].(float64) > 0 {
				topic = x.(m)
			}
		}
		if sum != s.(m)["active"] {
			t.Errorf("%v: topics have %v questions, the subject %v", s.(m)["name"], sum, s.(m)["active"])
		}
		total += sum
	}
	if total != 9 || topic["name_bn"] == "" {
		t.Errorf("%v questions on the shelves, first topic %v", total, topic)
	}
	// One topic: the list and the retry hold only its questions, with answer and sources to study.
	only := fmt.Sprintf("?topic_id=%v", topic["id"])
	list := c.want(200, "GET", "/vault"+only, nil)["list"].(m)
	if list["total"] != topic["active"] {
		t.Errorf("list has %v questions, the shelf %v", list["total"], topic["active"])
	}
	for _, x := range list["items"].([]any) {
		if x.(m)["topic"] != topic["name"] || x.(m)["answer"] == "" || x.(m)["sources"] == nil {
			t.Errorf("item = %v", x)
		}
	}
	retry := c.want(201, "POST", "/attempts", m{"mode": "vault_retry", "topic_id": topic["id"]})["id"].(string)
	if n := len(c.want(200, "GET", "/attempts/"+retry, nil)["questions"].([]any)); float64(n) != topic["active"] {
		t.Errorf("the retry has %d questions, want %v", n, topic["active"])
	}
	c.want(200, "POST", "/attempts/"+retry+"/submit", m{"changes": c.answer(retry, strings.Repeat("c", 20))})
	if sets := c.want(200, "GET", "/vault/shelves", nil)["sets"].(m); sets["almost"] != topic["active"] {
		t.Errorf("after one right answer: %v", sets)
	}

	// Marked questions stay, also the one that was right, until the learner removes them.
	marked := c.want(200, "GET", "/vault?set=saved", nil)["list"].(m)["items"].([]any)
	if len(marked) != 2 {
		t.Fatalf("%d marked questions, want 2", len(marked))
	}
	learner(t).want(200, "DELETE", fmt.Sprintf("/vault/saved/%v", marked[0].(m)["question_id"]), nil) // somebody else's mark
	c.want(200, "DELETE", fmt.Sprintf("/vault/saved/%v", marked[1].(m)["question_id"]), nil)
	if n := number(t, `SELECT count(*) FROM saved_questions WHERE user_id = $1`, c.id); n != 1 {
		t.Errorf("%d marked questions left, want 1", n)
	}
	c.want(201, "POST", "/attempts", m{"mode": "vault_retry", "set": "saved"})
	c.want(422, "GET", "/vault?set=nonsense", nil)
	c.want(422, "POST", "/attempts", m{"mode": "quick_run", "set": "saved"})
}

// ------------------------------------------------------------- billing

// checkout creates a payment and returns its ID.
func (c *client) checkout(body m) m {
	c.t.Helper()
	for k, v := range (m{"plan_code": "pro_month", "method": "bkash", "coupon_code": "", "idempotency_key": fmt.Sprint(time.Now().UnixNano())}) {
		if _, given := body[k]; !given {
			body[k] = v
		}
	}
	return c.want(201, "POST", "/checkout", body)
}

func TestBuyingPro(t *testing.T) {
	c := learner(t)
	c.take("full_mock", "") // the one that is free today
	c.want(402, "POST", "/attempts", m{"mode": "full_mock"})
	pay := c.checkout(m{"idempotency_key": "same-key-1"})
	if again := c.checkout(m{"idempotency_key": "same-key-1"}); again["id"] != pay["id"] {
		t.Error("the same key must not create a second payment")
	}
	if pay["amount_bdt"] != 129.0 || pay["status"] != "pending" {
		t.Errorf("payment = %v", pay)
	}
	path := "/checkout/" + pay["id"].(string)
	learner(t).want(404, "POST", path+"/complete", m{"outcome": "succeeded"}) // a stranger
	c.want(422, "POST", path+"/complete", m{"outcome": "free please"})

	var wait sync.WaitGroup
	for range 8 { // an impatient learner
		wait.Go(func() { c.raw("POST", path+"/complete", m{"outcome": "succeeded"}) })
	}
	wait.Wait()
	st := c.want(200, "GET", "/subscription", nil)
	subs := st["subscriptions"].([]any)
	if st["is_pro"] != true || len(subs) != 1 {
		t.Fatalf("status = %v", st)
	}
	starts, _ := time.Parse(time.RFC3339, subs[0].(m)["starts_at"].(string))
	ends, _ := time.Parse(time.RFC3339, subs[0].(m)["ends_at"].(string))
	if days := ends.Sub(starts).Hours() / 24; days != 30 {
		t.Errorf("the period has %v days", days)
	}
	c.want(200, "POST", path+"/complete", m{"outcome": "failed"}) // too late, the first result stays
	if got := c.want(200, "GET", path, nil)["status"]; got != "succeeded" {
		t.Errorf("status = %v", got)
	}
	c.start("full_mock") // unlocked at once

	renewal := c.checkout(m{"plan_code": "pro_week"})
	c.want(200, "POST", "/checkout/"+renewal["id"].(string)+"/complete", m{"outcome": "succeeded"})
	until, _ := time.Parse(time.RFC3339, c.want(200, "GET", "/subscription", nil)["pro_until"].(string))
	if until.Sub(ends).Hours()/24 != 7 {
		t.Errorf("an early renewal must be added at the end: %v after %v", until, ends)
	}
}

func TestFailedAndCancelledPaymentsGiveNothing(t *testing.T) {
	c := learner(t)
	for _, outcome := range []string{"failed", "cancelled"} {
		pay := c.checkout(m{})
		c.want(200, "POST", "/checkout/"+pay["id"].(string)+"/complete", m{"outcome": outcome})
	}
	if c.want(200, "GET", "/subscription", nil)["is_pro"] != false {
		t.Error("no payment, no Pro")
	}
	c.want(400, "POST", "/checkout", m{"plan_code": "pro_year", "method": "bkash", "idempotency_key": "12345678", "amount_bdt": 1}) // a price from the browser
}

func TestProEndsByItself(t *testing.T) {
	c := proLearner(t)
	c.start("full_mock")
	sql(t, `UPDATE subscriptions SET starts_at = now() - interval '9 days', ends_at = now() - interval '1 second' WHERE user_id = $1`, c.id)
	testStore.Delete(context.Background(), "billing:pro:"+c.id)
	if c.want(200, "GET", "/subscription", nil)["is_pro"] != false {
		t.Error("an old subscription must not count")
	}
	c.want(402, "POST", "/attempts", m{"mode": "vault_retry"})
}

func TestLastPartnerCodeIsUsedOnce(t *testing.T) {
	admin := staff(t, "admin")
	admin.want(200, "PUT", "/admin/coupons/last1", m{"partner_name": "P", "percent_off": 20, "commission_percent": 15, "max_redemptions": 1, "is_active": true})
	clients, payments := make([]*client, 6), make([]m, 6)
	for i := range clients { // everybody reaches the payment page while the code is still valid
		clients[i] = learner(t)
		payments[i] = clients[i].checkout(m{"coupon_code": "last1", "plan_code": "pro_season"})
		if payments[i]["amount_bdt"] != 360.0 || payments[i]["discount_bdt"] != 89.0 {
			t.Errorf("payment = %v", payments[i])
		}
	}
	var wait sync.WaitGroup
	results := make([]int, 6)
	for i, c := range clients { // then all of them pay together
		wait.Go(func() {
			results[i], _ = c.raw("POST", "/checkout/"+payments[i]["id"].(string)+"/complete", m{"outcome": "succeeded"})
		})
	}
	wait.Wait()
	paid := 0
	for _, status := range results {
		if status == 200 {
			paid++
		} else if status != 409 {
			t.Errorf("status %d", status)
		}
	}
	if paid != 1 || number(t, `SELECT redeemed_count FROM coupons WHERE code = 'LAST1'`) != 1 {
		t.Errorf("%d learners used a code that was valid once", paid)
	}
	learner(t).want(422, "POST", "/checkout/preview", m{"plan_code": "pro_month", "coupon_code": "LAST1"})
	testStore.Delete(context.Background(), "admin:dashboard") // another test may have filled this short cache
	partners := admin.want(200, "GET", "/admin/dashboard", nil)["partners"].([]any)
	if first := partners[0].(m); first["commission_bdt"] != 54.0 {
		t.Errorf("partner sales = %v", first)
	}
}

// ------------------------------------------------------------- AI coach

const goodExplanation = `{"summary":"AI summary","why_correct":"c","why_wrong":"w","example":"AI example","memory_tip":"m"}`

func TestExplainSimply(t *testing.T) {
	c := proLearner(t)
	r := c.take("daily_practice", "wc") // position 1 wrong, 2 correct, the rest skipped
	id := r["summary"].(m)["id"].(string)
	ask := func(position int, lang string) m {
		return m{"attempt_id": id, "position": position, "language": lang}
	}
	text := goodExplanation
	aiAnswer.Store(&text)
	before := aiCalls.Load()
	first := c.want(200, "POST", "/ai/explain", ask(1, "en"))
	if first["origin"] != "gemini" || first["content"].(m)["example"] != "AI example" {
		t.Errorf("answer = %v", first)
	}
	if again := c.want(200, "POST", "/ai/explain", ask(1, "en")); fmt.Sprint(again) != fmt.Sprint(first) { // the second request uses the stored answer
		t.Errorf("the stored answer differs: %v", again)
	}
	if n := aiCalls.Load() - before; n != 1 {
		t.Errorf("the provider was called %d times", n)
	}
	sql(t, `UPDATE ai_explanations SET version = 0`) // as if the instructions had changed since then
	for range 2 {
		c.want(200, "POST", "/ai/explain", ask(1, "en")) // asks again once and replaces the old answer
	}
	if n := aiCalls.Load() - before; n != 2 {
		t.Errorf("the provider was called %d times, want 2 after new instructions", n)
	}
	for _, secret := range []string{"Test Learner", "@example.com", c.id} {
		if strings.Contains(*aiBody.Load(), secret) {
			t.Errorf("personal data %q was sent to the provider", secret)
		}
	}
	if code := c.code(409, "POST", "/ai/explain", ask(2, "en")); code != "ALREADY_CORRECT" {
		t.Errorf("code = %s", code)
	}
	c.want(404, "POST", "/ai/explain", ask(99, "en"))
	proLearner(t).want(404, "POST", "/ai/explain", ask(1, "en")) // someone else's exam

	aiAnswer.Store(nil) // the provider is down
	fallback := c.want(200, "POST", "/ai/explain", ask(3, "bn"))
	if fallback["origin"] != "coach" || fallback["content"].(m)["example"] == "" {
		t.Errorf("fallback = %v", fallback)
	}
	if n := number(t, `SELECT count(*) FROM ai_explanations WHERE provider = 'coach'`); n != 0 {
		t.Error("built-in answers must not be stored")
	}
	free := learner(t)
	freeID := free.take("daily_practice", "w")["summary"].(m)["id"]
	free.want(402, "POST", "/ai/explain", m{"attempt_id": freeID, "position": 1, "language": "en"})
	free.want(402, "POST", "/ai/study-strategy", m{"language": "en"})
}

func TestStudyStrategy(t *testing.T) {
	c := proLearner(t)
	if code := c.code(409, "POST", "/ai/study-strategy", m{"language": "en"}); code != "NOT_ENOUGH_DATA" {
		t.Errorf("code = %s", code)
	}
	c.take("daily_practice", "wwwwwccccc")
	aiAnswer.Store(nil)
	s := c.want(200, "POST", "/ai/study-strategy", m{"language": "bn"})
	plan := s["content"].(m)
	if len(plan["daily_plan"].([]any)) != 7 || len(plan["weaknesses"].([]any)) == 0 {
		t.Errorf("strategy = %v", s)
	}
}

// ------------------------------------------------------------- admin

func TestSubjectAndTopicLifecycle(t *testing.T) {
	admin := staff(t, "admin")
	subject := m{"name": "Practice area", "name_bn": "অনুশীলন", "sort_order": 51, "syllabus_marks": 0}
	id := admin.want(200, "POST", "/admin/subjects", subject)["id"]
	path := fmt.Sprintf("/admin/subjects/%v", id)
	subject["name"] = "Practice area revised"
	admin.want(200, "PUT", path, subject)
	topic := m{"name": "Practice topic", "subject_id": id}
	topicID := admin.want(200, "POST", "/admin/topics", topic)["id"]
	topicPath := fmt.Sprintf("/admin/topics/%v", topicID)
	topic["name"] = "Practice topic revised"
	admin.want(200, "PUT", topicPath, topic)
	if number(t, `SELECT count(*) FROM subjects s JOIN topics t ON t.subject_id=s.id WHERE s.name='Practice area revised' AND t.name='Practice topic revised'`) != 1 {
		t.Fatal("edits were not saved")
	}
	admin.want(409, "DELETE", path, nil)
	admin.want(200, "DELETE", topicPath, nil)
	admin.want(200, "DELETE", path, nil)
}

func TestQuestionLifecycle(t *testing.T) {
	admin := staff(t, "admin")
	subject := admin.want(200, "POST", "/admin/subjects", m{"name": "Test Subject", "name_bn": "পরীক্ষা", "syllabus_marks": 0, "sort_order": 50})["id"]
	topic := admin.want(200, "POST", "/admin/topics", m{"name": "Test Topic", "subject_id": subject})["id"]
	admin.want(422, "POST", "/admin/topics", m{"name": "Test Topic", "subject_id": subject}) // used name
	form := m{"topic_id": topic, "body": "পরীক্ষামূলক প্রশ্ন কোনটি?", "option_a": "ক", "option_b": "খ", "option_c": "গ", "option_d": "ঘ", "correct_option": "B", "explanation": "e", "simple_example": ""}
	q := admin.want(200, "POST", "/admin/questions", form)
	path := fmt.Sprintf("/admin/questions/%v", q["id"])
	if q["language"] != "bn" || admin.code(409, "POST", "/admin/questions", form) != "DUPLICATE" {
		t.Errorf("question = %v", q)
	}
	form["option_b"], form["correct_option"] = "ক", "X"
	if fields := admin.want(422, "PUT", path, form)["error"].(m)["fields"].(m); fields["correct_option"] == nil {
		t.Errorf("fields = %v", fields)
	}
	if found := admin.want(200, "GET", "/admin/questions?q=পরীক্ষামূলক", nil); found["total"] != 1.0 {
		t.Errorf("search found %v", found["total"])
	}
	if found := admin.want(200, "GET", "/admin/questions?q=%25", nil); found["total"].(float64) > 20 {
		t.Error("% must be an ordinary character in a search")
	}
	admin.want(409, "DELETE", fmt.Sprintf("/admin/subjects/%v", subject), nil) // still has a topic

	// Use the question in an exam, then change and delete it.
	c := learner(t)
	id := c.want(201, "POST", "/attempts", m{"mode": "daily_practice", "subject_id": subject})["id"].(string)
	form["option_b"], form["correct_option"] = "খ", "C"
	admin.want(200, "PUT", path, form)
	admin.want(200, "DELETE", path, nil)
	if n := len(c.want(200, "GET", "/attempts/"+id, nil)["questions"].([]any)); n != 1 {
		t.Errorf("a deleted question must stay in a running exam, got %d", n)
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": []m{{"position": 1, "selected_option": "B", "is_marked": false, "is_guess": false, "client_seq": 1}}})
	r := c.want(200, "GET", "/attempts/"+id+"/result", nil)
	if r["summary"].(m)["correct"] != 1.0 || r["review"].([]any)[0].(m)["body"] != form["body"] {
		t.Error("the answer key of the start must count, and the text must stay readable")
	}
	admin.want(404, "GET", path, nil)
	learner(t).want(409, "POST", "/attempts", m{"mode": "daily_practice", "subject_id": subject}) // not in new exams
}

// The previous seed included sample rows that admins could already have removed.
func TestRetireSampleQuestions(t *testing.T) {
	ctx := context.Background()
	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	script, err := migrations.FS.ReadFile("00012_only_real_questions.sql")
	if err != nil {
		t.Fatal(err)
	}
	up, down, ok := strings.Cut(string(script), "-- +goose Down")
	if !ok {
		t.Fatal("missing rollback")
	}
	run := func(statement string) {
		t.Helper()
		if _, err := tx.Exec(ctx, statement); err != nil {
			t.Fatal(err)
		}
	}
	run(down)
	run(`INSERT INTO questions(topic_id, body, option_a, option_b, option_c, option_d, correct_option, source, deleted_at)
		SELECT (SELECT min(id) FROM topics), body, 'a', 'b', 'c', 'd', 'A', 'sample', removed
		FROM (VALUES ('Old sample', NULL::timestamptz), ('Already removed', now())) AS seed(body, removed)`)
	check := func(want string) {
		t.Helper()
		var active string
		if err := tx.QueryRow(ctx, `SELECT coalesce(string_agg(body, ','), '') FROM questions WHERE source = 'sample' AND deleted_at IS NULL`).Scan(&active); err != nil || active != want {
			t.Fatalf("active samples = %q, want %q, error %v", active, want, err)
		}
	}
	run(up)
	check("")
	run(down)
	check("Old sample")
}

func TestSourcesOfAQuestion(t *testing.T) {
	admin := staff(t, "admin")
	topic := number(t, `SELECT id FROM topics WHERE name = 'Governance'`)
	question := m{"topic_id": topic, "body": "Which source is good?", "option_a": "a", "option_b": "b", "option_c": "c", "option_d": "d", "correct_option": "A", "explanation": "", "simple_example": "",
		"sources": []m{{"title": "Rule of law", "publisher": "UN", "url": "https://www.un.org/ruleoflaw/"}}}
	saved := admin.want(200, "POST", "/admin/questions", question)
	if s := saved["sources"].([]any); len(s) != 1 || s[0].(m)["title"] != "Rule of law" {
		t.Errorf("sources = %v", s)
	}
	for _, bad := range []string{"javascript:alert(1)", "www.un.org", "", "ftp://un.org/x"} {
		question["sources"] = []m{{"title": "Bad", "publisher": "", "url": bad}}
		admin.want(422, "PUT", fmt.Sprintf("/admin/questions/%v", saved["id"]), question)
	}
	question["sources"] = []m{}
	if s := admin.want(200, "PUT", fmt.Sprintf("/admin/questions/%v", saved["id"]), question)["sources"].([]any); len(s) != 0 {
		t.Errorf("sources after removing them = %v", s)
	}
	admin.want(200, "DELETE", fmt.Sprintf("/admin/questions/%v", saved["id"]), nil)
}

// A complete original paper comes in as a CSV file with the column bcs_no. It then stands in the
// list of past exams and can be taken in one sitting with the time of the real exam.
func TestWholePaperImport(t *testing.T) {
	if n := number(t, `SELECT count(*) FROM questions WHERE source = 'sample' AND deleted_at IS NULL`); n != 0 {
		t.Errorf("%d invented questions are still in use", n)
	}
	file := "subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation,bcs_no\n"
	for i := range 200 {
		file += fmt.Sprintf("General Science,Physics,Paper question %d?,a%d,b,c,d,A,,13\n", i, i)
	}
	t.Cleanup(func() { sql(t, `UPDATE questions SET deleted_at = now() WHERE bcs_no = 13`) })
	if res := staff(t, "admin").want(200, "POST", "/admin/questions/import", file); res["added"] != 200.0 {
		t.Fatalf("import = %v", res)
	}
	c := proLearner(t)
	papers := c.want(200, "GET", "/question-bank", nil)["papers"].([]any)
	if last := papers[len(papers)-1].(m); last["bcs_no"] != 13.0 || last["questions"] != 200.0 {
		t.Errorf("the paper is not in the list: %v", last)
	}
	id := c.want(201, "POST", "/attempts", m{"mode": "past_bcs", "bcs_no": 13, "all": true})["id"].(string)
	view := c.want(200, "GET", "/attempts/"+id, nil)
	if n, ms := len(view["questions"].([]any)), view["remaining_ms"].(float64); n != 200 || ms < 7190_000 || ms > 7200_000 {
		t.Errorf("%d questions in %v ms, want 200 in two hours", n, ms)
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{})
}

func TestCSVImport(t *testing.T) {
	admin := staff(t, "admin")
	file := "subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation\n" +
		"General Science,Physics,Imported question one?,1,2,3,4,A,x\n" +
		"General Science,Physics,Imported question two?,1,2,3,4,Z,x\n"
	res := admin.want(200, "POST", "/admin/questions/import", file)
	if res["added"] != 1.0 || res["errors"].([]any)[0].(m)["line"] != 3.0 {
		t.Errorf("import = %v", res)
	}
	if again := admin.want(200, "POST", "/admin/questions/import", file); again["added"] != 0.0 || again["skipped"] != 1.0 {
		t.Errorf("second import = %v", again)
	}
	admin.want(422, "POST", "/admin/questions/import", "not,a,question,file\n1,2,3,4\n")
}

func TestCustomQuizRulesRespectBuilderLimits(t *testing.T) {
	admin := staff(t, "admin")
	for _, count := range []int{4, 101} {
		admin.want(422, "PUT", "/admin/exam-configs/custom", m{"title": "Custom Quiz", "question_count": count, "duration_seconds": 600, "marks_correct_x100": 100, "marks_wrong_x100": 50, "pass_percent": 50})
	}
}

func TestRulesApplyToNewExamsOnly(t *testing.T) {
	admin, c := staff(t, "admin"), proLearner(t)
	running := c.start("daily_practice")
	rule := m{"title": "Daily Practice", "question_count": 4, "duration_seconds": 120, "marks_correct_x100": 200, "marks_wrong_x100": 100, "pass_percent": 75, "free_daily_limit": 2, "pro_daily_limit": nil}
	admin.want(200, "PUT", "/admin/exam-configs/daily_practice", rule)
	defer func() { // put the normal rules back for other tests
		rule["question_count"], rule["duration_seconds"], rule["marks_correct_x100"], rule["marks_wrong_x100"], rule["pass_percent"] = 10, 600, 100, 50, 50
		admin.want(200, "PUT", "/admin/exam-configs/daily_practice", rule)
	}()
	c.want(200, "POST", "/attempts/"+running+"/submit", m{"changes": c.answer(running, "cccccccccc")})
	if s := c.want(200, "GET", "/attempts/"+running+"/result", nil)["summary"].(m); s["score"] != 10.0 {
		t.Errorf("a running exam must keep its rules: %v", s)
	}
	if s := c.take("daily_practice", "cccw")["summary"].(m); s["score"] != 5.0 || s["full_marks"] != 8.0 || s["passed"] != false {
		t.Errorf("new rules: %v", s)
	}
	rule["question_count"], rule["duration_seconds"] = 0, 10
	bad := admin.want(422, "PUT", "/admin/exam-configs/daily_practice", rule)
	if len(bad["error"].(m)["fields"].(m)) != 2 {
		t.Errorf("fields = %v", bad)
	}
	rule["question_count"], rule["duration_seconds"] = 4, 120
}

func TestReportsAndAudit(t *testing.T) {
	admin, c := staff(t, "admin"), learner(t)
	c.want(201, "POST", "/questions/1/report", m{"reason": "typo", "note": "first"})
	c.want(201, "POST", "/questions/1/report", m{"reason": "outdated", "note": "second"}) // replaces the first
	c.want(404, "POST", "/questions/999999/report", m{"reason": "typo", "note": ""})
	c.want(422, "POST", "/questions/1/report", m{"reason": "bored", "note": ""})
	list := admin.want(200, "GET", "/admin/reports?status=open", nil)
	report := list["items"].([]any)[0].(m)
	if list["total"] != 1.0 || report["note"] != "second" {
		t.Errorf("reports = %v", list)
	}
	admin.want(200, "PATCH", fmt.Sprintf("/admin/reports/%v", report["id"]), m{"status": "resolved"})
	entry := admin.want(200, "GET", "/admin/audit?size=5", nil)["items"].([]any)
	if len(entry) == 0 || entry[0].(m)["actor"] != "Demo Admin" {
		t.Errorf("audit = %v", entry)
	}
	admin.want(200, "PUT", "/admin/settings/ai_daily_limit", m{"value": 30})
	admin.want(422, "PUT", "/admin/settings/vault_mastery_target", m{"value": 0})
	admin.want(404, "PUT", "/admin/settings/secret", m{"value": 1})
}

// A vault retry repeats questions whose answers the learner has just read. Its high
// score must not raise the average, the best score or the chart.
func TestVaultRetriesDoNotRaiseTheScores(t *testing.T) {
	c := proLearner(t)
	c.take("daily_practice", "wwwccccccc") // 7 right and 3 wrong = 5.5 of 10 marks
	c.take("vault_retry", "ccc")           // 100%, but only with known questions
	o := c.want(200, "GET", "/analytics/overview", nil)
	if o["average_percent"] != 55.0 || o["best_percent"] != 55.0 {
		t.Errorf("average %v and best %v, want 55 for both", o["average_percent"], o["best_percent"])
	}
	if trend, _ := o["trend"].([]any); len(trend) != 1 || trend[0].(m)["mode"] != "daily_practice" {
		t.Errorf("chart = %v, want only the daily practice", o["trend"])
	}
	if o["exams"] != 2.0 || len(o["recent"].([]any)) != 2 { // the lists still show every exam
		t.Errorf("%v exams, recent = %v", o["exams"], o["recent"])
	}
	testStore.Delete(context.Background(), "admin:dashboard") // another test may have filled this short cache
	totals := staff(t, "admin").want(200, "GET", "/admin/dashboard", nil)["totals"].(m)
	want := number(t, `SELECT round(avg(percentage))::int FROM attempts WHERE status <> 'in_progress' AND mode <> 'vault_retry'`)
	if got := math.Round(totals["average_percent"].(float64)); got != float64(want) {
		t.Errorf("admin average = %v, want %d", got, want)
	}
}

func TestProProgressPage(t *testing.T) {
	pro := staff(t, "pro") // the seeded account with six exams
	o := pro.want(200, "GET", "/analytics/overview", nil)
	if o["exams"].(float64) < 6 || o["streak_days"].(float64) < 6 || len(o["subjects"].([]any)) < 10 || o["guess"].(m)["guesses"].(float64) < 5 {
		t.Errorf("overview = %.600v", o)
	}
	real := o["projection"].(m)
	if real["marks"] != 200.0 || real["low"].(float64) >= real["score"].(float64) || real["high"].(float64) <= real["score"].(float64) {
		t.Errorf("projection = %v", real)
	}
	if len(o["days"].([]any)) < 6 || o["totals"].(m)["lost_marks"].(float64) <= 0 || o["subjects"].([]any)[0].(m)["before"] == nil {
		t.Errorf("days, totals or comparison are missing: %.900v", o)
	}
	free := learner(t).want(200, "GET", "/analytics/overview", nil)
	if free["projection"] != nil {
		t.Error("the projection is part of Pro")
	}
	if free["topics"] != nil || free["guess"] != nil || free["exams"] != 0.0 {
		t.Errorf("free overview = %v", free)
	}
}

// ------------------------------------------------------------- operations

// Every link of our source file belongs to a question, and the AI answer carries it.
func TestSourcesReachTheLearner(t *testing.T) {
	if n := number(t, `SELECT count(DISTINCT question_id) FROM question_sources`); n < 461 {
		t.Errorf("only %d questions have sources", n)
	}
	if n := number(t, `SELECT count(DISTINCT t.id) FROM topics t JOIN questions q ON q.topic_id = t.id WHERE t.name_bn = '' AND q.source <> 'admin'`); n != 0 {
		t.Errorf("%d topics have no Bangla name", n)
	}
	c := proLearner(t)
	id := c.start("daily_practice")
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": []m{}})
	position := number(t, `SELECT min(aq.position) FROM attempt_questions aq JOIN question_sources s USING (question_id) WHERE aq.attempt_id = $1`, id)
	review := c.want(200, "GET", "/attempts/"+id+"/result", nil)["review"].([]any)
	if len(review[position-1].(m)["sources"].([]any)) == 0 {
		t.Fatal("missing sources on the marked sheet")
	}
	aiAnswer.Store(nil)
	sources := c.want(200, "POST", "/ai/explain", m{"attempt_id": id, "position": position, "language": "bn"})["sources"].([]any)
	if link := sources[0].(m); !strings.HasPrefix(link["url"].(string), "http") || link["title"] == "" || link["publisher"] == "" {
		t.Errorf("source = %v", link)
	}
}

func TestSeedIsRepeatable(t *testing.T) {
	before := number(t, `SELECT (SELECT count(*) FROM questions) + (SELECT count(*) FROM users) + (SELECT count(*) FROM coupons)`)
	cfg := testConfig()
	if err := theApp.Seed(context.Background(), cfg); err != nil {
		t.Fatal(err)
	}
	if after := number(t, `SELECT (SELECT count(*) FROM questions) + (SELECT count(*) FROM users) + (SELECT count(*) FROM coupons)`); after != before {
		t.Errorf("a second seed changed the number of rows from %d to %d", before, after)
	}
	if n := number(t, `SELECT count(*) FROM questions WHERE source = 'official' AND simple_example <> ''`); n != 50 {
		t.Errorf("%d official questions have an example", n)
	}
}

func TestMonitorProbes(t *testing.T) {
	for _, path := range []string{"/healthz", "/readyz"} {
		res, err := http.Head(srv.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		body, err := io.ReadAll(res.Body)
		res.Body.Close()
		if err != nil || res.StatusCode != http.StatusOK || len(body) != 0 || res.Header.Get("Cache-Control") != "no-store" {
			t.Errorf("HEAD %s: status %d, body %q, cache %q, err %v", path, res.StatusCode, body, res.Header.Get("Cache-Control"), err)
		}
	}
}

func TestHealthAndErrors(t *testing.T) {
	for path, want := range map[string]int{"/healthz": 200, "/readyz": 200, "/metrics": 200, "/nothing": 404} {
		res, err := http.Get(srv.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != want {
			t.Errorf("%s: status %d", path, res.StatusCode)
		}
	}
	res, err := http.Get(srv.URL + "/readyz")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if body, _ := io.ReadAll(res.Body); !strings.Contains(string(body), `"version":"abc1234"`) {
		t.Errorf("/readyz does not name the running version: %s", body)
	}
	c := learner(t)
	if id := c.want(404, "GET", "/attempts/not-an-id", nil)["error"].(m)["request_id"]; id == "" {
		t.Error("errors need a request ID")
	}
	c.want(400, "PATCH", "/me", `{"name":`)
	c.want(413, "PATCH", "/me", `{"name":"`+strings.Repeat("x", 2<<20)+`"}`)
}

// ------------------------------------------------------------- past BCS, flashcards, games, coach

func TestPastBCSPractice(t *testing.T) {
	c := proLearner(t)
	bank := c.want(200, "GET", "/question-bank", nil)
	papers := bank["papers"].([]any)
	if len(papers) != 19 { // every general BCS from the 27th to the 50th that had a preliminary
		t.Fatalf("%d past exams", len(papers))
	}
	for i, p := range papers {
		p := p.(m)
		if stored := number(t, `SELECT count(*) FROM questions WHERE bcs_no = $1 AND deleted_at IS NULL`, p["bcs_no"]); p["questions"] != float64(stored) || p["right"] != 0.0 {
			t.Errorf("paper %v, the bank has %d questions", p, stored)
		}
		if i > 0 && p["bcs_no"].(float64) >= papers[i-1].(m)["bcs_no"].(float64) {
			t.Error("the newest exam must come first")
		}
	}
	// a mix holds only questions from past exams, and each one says which
	exam := c.want(200, "GET", "/attempts/"+c.start("past_bcs"), nil)
	questions := exam["questions"].([]any)
	if len(questions) != 20 {
		t.Fatalf("%d questions", len(questions))
	}
	for _, q := range questions {
		if q.(m)["bcs_no"] == 0.0 {
			t.Errorf("not from a past exam: %v", q)
		}
	}
	// one exam only
	sql(t, `DELETE FROM attempts WHERE user_id = $1`, c.id)
	id := c.want(201, "POST", "/attempts", m{"mode": "past_bcs", "bcs_no": 46})["id"].(string)
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id WHERE aq.attempt_id = $1 AND q.bcs_no <> 46`, id); n != 0 {
		t.Errorf("%d questions are not from the 46th BCS", n)
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{"changes": c.answer(id, "ccccc")})
	for _, p := range c.want(200, "GET", "/question-bank", nil)["papers"].([]any) {
		if p := p.(m); p["bcs_no"] == 46.0 && p["right"] != 5.0 {
			t.Errorf("progress = %v, want 5 right", p)
		}
	}
	c.want(422, "POST", "/attempts", m{"mode": "quick_run", "bcs_no": 46})
	c.want(409, "POST", "/attempts", m{"mode": "past_bcs", "bcs_no": 12}) // we have no questions of the 12th BCS

	// all questions of one exam in one sitting, at the same pace of 36 seconds each
	all := c.want(201, "POST", "/attempts", m{"mode": "past_bcs", "bcs_no": 37, "all": true})["id"].(string)
	stored := number(t, `SELECT count(*) FROM questions WHERE bcs_no = 37 AND deleted_at IS NULL`)
	view := c.want(200, "GET", "/attempts/"+all, nil)
	if n := len(view["questions"].([]any)); n != stored || n <= 20 {
		t.Errorf("the whole exam has %d questions, the bank %d", n, stored)
	}
	if ms := view["remaining_ms"].(float64); ms < float64(stored*36-5)*1000 || ms > float64(stored*36)*1000 {
		t.Errorf("time for %d questions: %v ms", stored, ms)
	}
	c.want(200, "POST", "/attempts/"+all+"/submit", m{})
	c.want(422, "POST", "/attempts", m{"mode": "past_bcs", "all": true}) // of which exam?

	// one topic, and really nothing else
	topic := 0.0
	for _, s := range bank["subjects"].([]any) {
		s := s.(m)
		sum := 0.0
		for _, x := range s["topics"].([]any) {
			sum += x.(m)["questions"].(float64)
		}
		if sum != s["questions"] {
			t.Errorf("%v: the topics hold %v of %v questions", s["name"], sum, s["questions"])
		}
		topic = s["topics"].([]any)[0].(m)["id"].(float64)
	}
	one := c.want(201, "POST", "/attempts", m{"mode": "past_bcs", "topic_id": topic})["id"].(string)
	if n := number(t, `SELECT count(*) FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id WHERE aq.attempt_id = $1 AND q.topic_id <> $2`, one, topic); n != 0 {
		t.Errorf("%d questions are from another topic", n)
	}
}

func TestModelTestIsLikeTheRealExam(t *testing.T) {
	if code := learner(t).code(402, "POST", "/attempts", m{"mode": "model_test"}); code != "PRO_REQUIRED" {
		t.Errorf("code %s", code)
	}
	c := proLearner(t)
	id := c.start("model_test")
	view := c.want(200, "GET", "/attempts/"+id, nil)
	if n, ms := len(view["questions"].([]any)), view["remaining_ms"].(float64); n != 200 || ms > 7200000 || ms < 7195000 {
		t.Fatalf("%d questions, %v ms", n, ms)
	}
	// every subject has exactly its marks in the syllabus
	if n := number(t, `SELECT count(*) FROM (SELECT s.syllabus_marks - count(*) AS diff FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id
		JOIN topics t ON t.id = q.topic_id JOIN subjects s ON s.id = t.subject_id WHERE aq.attempt_id = $1 GROUP BY s.id) x WHERE diff <> 0`, id); n != 0 {
		t.Errorf("%d subjects have a wrong number of questions", n)
	}
	c.want(422, "POST", "/attempts", m{"mode": "model_test", "subject_id": 1})
}

func TestStudyShowsAnswersButNeverOfARunningExam(t *testing.T) {
	c := learner(t)
	page := c.want(200, "GET", "/study?bcs_no=45&size=100", nil)
	items := page["items"].([]any)
	if stored := number(t, `SELECT count(*) FROM questions WHERE bcs_no = 45 AND deleted_at IS NULL`); len(items) != stored || page["total"] != float64(stored) {
		t.Fatalf("%d of %d questions", len(items), stored)
	}
	for _, q := range items {
		if q := q.(m); q["bcs_no"] != 45.0 || q["correct_option"] == "" || q["explanation"] == "" {
			t.Errorf("not ready for reading: %v", q)
		}
	}
	// the second page goes on where the first one ends
	first, second := c.want(200, "GET", "/study?size=10", nil)["items"].([]any), c.want(200, "GET", "/study?size=10&page=2", nil)["items"].([]any)
	if len(first) != 10 || len(second) != 10 || first[9].(m)["question_id"] == second[0].(m)["question_id"] {
		t.Error("the pages do not follow each other")
	}
	if beyond := c.want(200, "GET", "/study?page=9999", nil)["items"].([]any); len(beyond) != 0 {
		t.Errorf("page 9999 has %d questions", len(beyond))
	}
	// Questions of a running exam disappear until it is over.
	id := c.want(201, "POST", "/attempts", m{"mode": "past_bcs", "bcs_no": 45})["id"].(string)
	if got := c.want(200, "GET", "/study?bcs_no=45&size=100", nil)["total"]; got != float64(len(items)-20) {
		t.Errorf("%v questions are visible during the exam, want %d", got, len(items)-20)
	}
	c.want(200, "POST", "/attempts/"+id+"/submit", m{})
	if got := c.want(200, "GET", "/study?bcs_no=45&size=100", nil)["total"]; got != float64(len(items)) {
		t.Errorf("after the exam %v questions are visible", got)
	}
	newClient(t).want(401, "GET", "/study", nil)
}

func TestStreak(t *testing.T) {
	c := learner(t)
	if s := c.want(200, "GET", "/streak", nil); s["current"] != 0.0 || s["today"] != false || s["next"] != 3.0 || len(s["week"].([]any)) != 7 {
		t.Fatalf("a new learner has %v", s)
	}
	c.take("daily_practice", "c")
	c.take("quick_run", "c")
	sql(t, `UPDATE attempts SET submitted_at = submitted_at - interval '1 day', started_at = started_at - interval '1 day' WHERE user_id = $1 AND mode = 'quick_run'`, c.id)
	// Two days ago there was no exam but a quick game, and that counts. A few cards do not.
	sql(t, `INSERT INTO quick_usage (user_id, day, cards, rounds) VALUES ($1, (now() AT TIME ZONE 'Asia/Dhaka')::date - 2, 0, 1), ($1, (now() AT TIME ZONE 'Asia/Dhaka')::date - 3, 9, 0)`, c.id)
	s := c.want(200, "GET", "/streak", nil)
	if s["current"] != 3.0 || s["longest"] != 3.0 || s["total"] != 3.0 || s["today"] != true || s["next"] != 7.0 || len(s["badges"].([]any)) != 1 {
		t.Errorf("after three days: %v", s)
	}
	if o := c.want(200, "GET", "/analytics/overview", nil); o["streak_days"] != 3.0 {
		t.Errorf("the progress page says %v", o["streak_days"])
	}
}

func TestLeaderboard(t *testing.T) {
	best, second := proLearner(t), learner(t)
	sql(t, `UPDATE users SET name = 'Best Learner', target_bcs = 77 WHERE id = $1`, best.id)
	sql(t, `UPDATE users SET name = 'দ্বিতীয় শিক্ষার্থী', target_bcs = 77 WHERE id = $1`, second.id)
	best.take("daily_practice", "cccccccccc")   // 10 marks
	second.take("daily_practice", "ccccccwwww") // 6 right, 4 wrong: 6 - 2 = 4 marks
	board := func(c *client, query string) m { return c.want(200, "GET", "/leaderboard?target_bcs=77"+query, nil) }

	b := board(second, "")
	rows := b["rows"].([]any)
	if len(rows) != 2 || b["learners"] != 2.0 || rows[0].(m)["points"] != 10.0 || rows[1].(m)["points"] != 4.0 {
		t.Fatalf("board = %v", b)
	}
	if me := b["me"].(m); me["rank"] != 2.0 || me["is_me"] != true || b["gap"] != 6.0 {
		t.Errorf("my row = %v, gap %v", me, b["gap"])
	}
	// Nobody sees a full name, an ID or an email address.
	if rows[0].(m)["name"] != "Best L." || rows[1].(m)["name"] != "দ্বিতীয় শি." || len(rows[0].(m)) != 7 {
		t.Errorf("rows = %v", rows)
	}
	// Last week is empty, and a wrong word is refused.
	if last := board(best, "&period=last"); len(last["rows"].([]any)) != 0 || last["me"] != nil {
		t.Errorf("last week = %v", last)
	}
	best.want(422, "GET", "/leaderboard?period=year", nil)
	// Hidden learners disappear for everybody. The list is counted once a minute, so ask for another one.
	if u := best.want(200, "PUT", "/me/board", m{"show": false}); u["on_board"] != false {
		t.Errorf("profile = %v", u)
	}
	if month := board(second, "&period=month"); month["learners"] != 1.0 || month["me"].(m)["rank"] != 1.0 {
		t.Errorf("after hiding: %v", month)
	}
}

func TestFlashcardsComeBackAtTheRightTime(t *testing.T) {
	c := proLearner(t)
	deck := func(filter string) []any { return c.want(200, "GET", "/cards"+filter, nil)["cards"].([]any) }
	first := deck("")
	if len(first) != 20 {
		t.Fatalf("%d cards", len(first))
	}
	card := first[0].(m)
	path := fmt.Sprintf("/cards/%.0f", card["question_id"])
	if card["explanation"] == "" || card["options"].(m)[card["correct_option"].(string)] == "" || card["box"] != 0.0 {
		t.Errorf("card = %v", card)
	}
	// known: box 2, back in two days; the same day again changes nothing
	for range 2 {
		if got := c.want(200, "POST", path, m{"known": true}); got["box"] != 2.0 || got["days"] != 2.0 || got["left_today"] != nil {
			t.Errorf("after a known card: %v", got)
		}
	}
	has := func(cards []any, id any) bool {
		return slices.ContainsFunc(cards, func(x any) bool { return x.(m)["question_id"] == id })
	}
	if has(deck(""), card["question_id"]) {
		t.Error("a card that is not due must not come back")
	}
	// two days later it is the first one, and moves up to box 3
	sql(t, `UPDATE flashcards SET due_on = due_on - 2, last_seen_at = last_seen_at - interval '2 days' WHERE user_id = $1`, c.id)
	if next := deck("")[0].(m); next["question_id"] != card["question_id"] || next["box"] != 2.0 {
		t.Errorf("a due card must come first: %v", next)
	}
	if got := c.want(200, "POST", path, m{"known": true}); got["box"] != 3.0 || got["days"] != 4.0 {
		t.Errorf("second time known: %v", got)
	}
	if got := c.want(200, "POST", path, m{"known": false}); got["box"] != 1.0 || got["days"] != 1.0 {
		t.Errorf("forgotten: %v", got)
	}
	if sum := c.want(200, "GET", "/cards/summary", nil); sum["boxes"].([]any)[0] != 1.0 || sum["reviewed_today"] != 4.0 || sum["cards_left"] != nil {
		t.Errorf("summary = %v", sum)
	}
	// filters
	for _, x := range deck("?from=past&bcs_no=46") {
		if x.(m)["bcs_no"] != 46.0 {
			t.Errorf("wrong exam: %v", x)
		}
	}
	if n := len(deck("?from=mistakes")); n != 0 {
		t.Errorf("%d mistakes without an exam", n)
	}
	c.take("daily_practice", "wwwccccccc")
	if n := len(deck("?from=mistakes")); n != 3 {
		t.Errorf("%d cards from three mistakes", n)
	}
	c.want(422, "GET", "/cards?from=nowhere", nil)
	c.want(404, "POST", "/cards/99999999", m{"known": true})
}

// A card shows the answer, so the questions of a running exam must stay away from it.
func TestCardsKeepARunningExamSecret(t *testing.T) {
	c := proLearner(t)
	id := c.start("full_mock")
	for _, path := range []string{"/cards", "/cards?from=past"} {
		for _, x := range c.want(200, "GET", path, nil)["cards"].([]any) {
			if number(t, `SELECT count(*) FROM attempt_questions WHERE attempt_id = $1 AND question_id = $2`, id, int64(x.(m)["question_id"].(float64))) != 0 {
				t.Fatalf("%s shows a question of the running exam", path)
			}
		}
	}
	for _, x := range c.want(200, "POST", "/quick/rounds", m{})["cards"].([]any) {
		if number(t, `SELECT count(*) FROM attempt_questions WHERE attempt_id = $1 AND question_id = $2`, id, int64(x.(m)["question_id"].(float64))) != 0 {
			t.Fatal("a quick game shows a question of the running exam")
		}
	}
}

func TestQuickPracticeLimitsOfFree(t *testing.T) {
	admin, c := staff(t, "admin"), learner(t)
	admin.want(200, "PUT", "/admin/settings/cards_free_daily", m{"value": 3})
	defer admin.want(200, "PUT", "/admin/settings/cards_free_daily", m{"value": 20})
	if rules := newClient(t).want(200, "GET", "/quick-rules", nil); rules["cards_free_daily"] != 3.0 || rules["rounds_free_daily"] != 5.0 {
		t.Errorf("rules = %v", rules)
	}
	cards := c.want(200, "GET", "/cards", nil)
	if n := len(cards["cards"].([]any)); n != 3 || cards["left_today"] != 3.0 {
		t.Fatalf("%d cards, %v left", n, cards["left_today"])
	}
	// many taps at the same moment must not pass the limit
	var wait sync.WaitGroup
	for range 12 {
		wait.Go(func() {
			c.raw("POST", fmt.Sprintf("/cards/%.0f", cards["cards"].([]any)[0].(m)["question_id"]), m{"known": true})
		})
	}
	wait.Wait()
	if n := number(t, `SELECT cards FROM quick_usage WHERE user_id = $1`, c.id); n != 3 {
		t.Errorf("%d cards were counted, the limit is 3", n)
	}
	if code := c.code(402, "GET", "/cards", nil); code != "PLAN_LIMIT" {
		t.Errorf("code = %s", code)
	}
	for range 5 {
		if n := len(c.want(200, "POST", "/quick/rounds", m{})["cards"].([]any)); n != 40 {
			t.Errorf("a round has %d questions", n)
		}
	}
	if code := c.code(402, "POST", "/quick/rounds", m{}); code != "PLAN_LIMIT" {
		t.Errorf("code = %s", code)
	}
}

func TestCoachKnowsTheGoal(t *testing.T) {
	c := proLearner(t)
	in := func(days int) string {
		return time.Now().In(time.FixedZone("Dhaka", 6*3600)).AddDate(0, 0, days).Format(time.DateOnly)
	}
	me := c.want(200, "GET", "/me", nil)
	if me["exam_date"] != nil || me["daily_minutes"] != 60.0 || me["target_score"] != 120.0 {
		t.Errorf("a new learner starts with %v", me)
	}
	if me = c.want(200, "PUT", "/me/goal", m{"exam_date": in(70), "daily_minutes": 90, "target_score": 130}); me["exam_date"] != in(70) {
		t.Errorf("saved goal = %v", me)
	}
	for name, bad := range map[string]m{
		"past day":  {"exam_date": in(-9), "daily_minutes": 60, "target_score": 120},
		"no day":    {"exam_date": "soon", "daily_minutes": 60, "target_score": 120},
		"too much":  {"exam_date": "", "daily_minutes": 60, "target_score": 201},
		"too short": {"exam_date": "", "daily_minutes": 5, "target_score": 120},
	} {
		if got := c.code(422, "PUT", "/me/goal", bad); got != "VALIDATION" {
			t.Errorf("%s: %s", name, got)
		}
	}
	c.want(409, "POST", "/ai/ask", m{"question": "What is my weakest subject?", "language": "en"}) // no exam yet
	c.take("quick_run", strings.Repeat("cw", 25))
	plan := c.want(200, "POST", "/ai/study-strategy", m{"language": "en"})["content"].(m)
	goal := plan["goal"].(m)
	if goal["target"] != 130.0 || goal["days_left"] != 70.0 || goal["per_week"].(float64) <= 0 {
		t.Errorf("goal = %v", goal)
	}
	if len(plan["findings"].([]any)) < 3 || plan["note"] == "" {
		t.Errorf("plan = %v", plan)
	}
	sum := 0.0
	for _, step := range plan["daily_plan"].([]any)[0].(m)["steps"].([]any) {
		sum += step.(m)["minutes"].(float64)
	}
	if sum != 90 {
		t.Errorf("the first day has %v minutes, the learner has 90", sum)
	}
	answer := c.want(200, "POST", "/ai/ask", m{"question": "What should I do today?", "language": "en"})["content"].(m)
	if answer["answer"] == "" || answer["mode"] != "daily_practice" {
		t.Errorf("answer = %v", answer)
	}
	c.want(422, "POST", "/ai/ask", m{"question": " ", "language": "en"})
	c.want(422, "POST", "/ai/ask", m{"question": strings.Repeat("x", 301), "language": "en"})
	learner(t).want(402, "POST", "/ai/ask", m{"question": "Help me please", "language": "en"})
	// an empty date is allowed again
	if me = c.want(200, "PUT", "/me/goal", m{"exam_date": "", "daily_minutes": 30, "target_score": 100}); me["exam_date"] != nil {
		t.Errorf("the date must be gone: %v", me["exam_date"])
	}
	goal = c.want(200, "POST", "/ai/study-strategy", m{"language": "en"})["content"].(m)["goal"].(m)
	if goal["days_left"] != -1.0 || goal["per_week"] != 0.0 || goal["target"] != 100.0 {
		t.Errorf("without a date: %v", goal)
	}
	// a date that has passed is no goal any more
	sql(t, `UPDATE users SET exam_date = '2020-01-01' WHERE id = $1`, c.id)
	if goal = c.want(200, "POST", "/ai/study-strategy", m{"language": "bn"})["content"].(m)["goal"].(m); goal["days_left"] != -1.0 {
		t.Errorf("with an old date: %v", goal)
	}
}

// What the progress page shows must add up: expected marks and missing marks give 200.
func TestExpectedAndMissingMarksAddUp(t *testing.T) {
	c := proLearner(t)
	c.take("full_mock", strings.Repeat("cwc-", 25))
	o := c.want(200, "GET", "/analytics/overview", nil)
	missing, marks := 0.0, 0.0
	for _, x := range o["subjects"].([]any) {
		missing += x.(m)["marks_at_stake"].(float64)
		marks += x.(m)["syllabus_marks"].(float64)
	}
	if got := o["projection"].(m)["score"].(float64) + missing; marks != 200 || math.Abs(got-200) > 0.6 {
		t.Errorf("expected %v + missing %v = %v, want 200", o["projection"].(m)["score"], missing, got)
	}
	if h := o["habits"].(m); h["skip_share"] != 0.25 || h["minus_per_100"] != 12.5 || h["active_days"] != 1.0 {
		t.Errorf("habits = %v", h)
	}
}
