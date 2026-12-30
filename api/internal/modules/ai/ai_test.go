package ai

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

var question = contracts.Question{ID: 1, SubjectName: "General Science", Topic: "Physics", Body: "What is the SI unit of force?",
	OptionA: "Watt", OptionB: "Joule", OptionC: "Pascal", OptionD: "Newton", Correct: "D", Explanation: "Force is measured in newtons."}

var stats = contracts.LearnerStats{Attempts: 3, Answered: 60, Total: 80,
	Subjects: []contracts.Tally{{SubjectID: 1, Subject: "Bangla", SubjectBn: "বাংলা", Accuracy: 0.4, MarksAtStake: 18}, {SubjectID: 2, Subject: "Science", Accuracy: 0.8, MarksAtStake: 3}},
	Topics:   []contracts.Tally{{SubjectID: 1, Topic: "Grammar", Accuracy: 0.2}}}

// The built-in coach must always give a complete answer, in both languages.
func TestCoachAlwaysAnswers(t *testing.T) {
	empty := contracts.Question{SubjectName: "A new subject", Topic: "T", OptionA: "x", OptionB: "y", Correct: "A"}
	for _, lang := range []string{"en", "bn"} {
		for _, q := range []contracts.Question{question, empty} {
			for _, selected := range []string{"B", Skipped} {
				e, err := (Coach{}).Explain(context.Background(), ExplainRequest{Question: q, Selected: selected, Language: lang})
				if err != nil || e.check() != nil {
					t.Errorf("%s %s %s: %+v, %v", lang, q.SubjectName, selected, e, err)
				}
			}
		}
		for _, advice := range []string{"keep", "skip", "narrow", "none"} {
			st := stats
			st.Guess.Advice = advice
			s, err := (Coach{}).Strategy(context.Background(), StrategyRequest{Stats: st, Language: lang})
			if err != nil || s.check() != nil {
				t.Errorf("%s %s: %+v, %v", lang, advice, s, err)
			}
			if !strings.Contains(s.Weaknesses[0].Detail, "Grammar") {
				t.Errorf("the plan must name the weak topic: %q", s.Weaknesses[0].Detail)
			}
		}
	}
}

// busy is a learner with every habit that the coach can see.
var busy = contracts.LearnerStats{Attempts: 12, Answered: 500, Total: 700, Expected: 77.4,
	Subjects: []contracts.Tally{
		{SubjectID: 1, Subject: "Bangladesh Affairs", SubjectBn: "বাংলাদেশ বিষয়াবলি", SyllabusMarks: 25, Total: 60, Correct: 25, Wrong: 30, Skipped: 5, Accuracy: 0.42, MarksAtStake: 20.8},
		{SubjectID: 2, Subject: "General Science", SyllabusMarks: 15, Total: 40, Correct: 32, Wrong: 6, Skipped: 2, Accuracy: 0.8, MarksAtStake: 4}},
	Topics: []contracts.Tally{{SubjectID: 1, TopicID: 7, Topic: "History", TopicBn: "ইতিহাস", Accuracy: 0.3, Correct: 6, Total: 20}, {SubjectID: 1, TopicID: 8, Topic: "Constitution", TopicBn: "সংবিধান", Accuracy: 0.5, Correct: 5, Total: 10}},
	Guess:  contracts.GuessReport{Guesses: 40, GuessCorrect: 8, GuessAccuracy: 0.2, SureAnswers: 300, SureCorrect: 160, SureAccuracy: 0.53, NetMarks: -8, Advice: "skip"},
	Habits: contracts.Habits{Pace: 44, TimeOuts: 2, SkipShare: 0.3, MinusMarks: 14, Repeated: 12, ActiveDays: 3}}

// Every day must fill the time a learner has, whether that is 15 minutes or five hours.
func TestPlanFitsTheTime(t *testing.T) {
	for _, minutes := range []int{15, 30, 45, 60, 90, 180, 300} {
		s, err := (Coach{}).Strategy(context.Background(), StrategyRequest{Stats: busy, Goal: contracts.Goal{Score: 120, Minutes: minutes, DaysLeft: 90}, Language: "en"})
		if err != nil || s.check() != nil {
			t.Fatalf("%d minutes: %v %v", minutes, err, s.check())
		}
		for _, d := range s.DailyPlan {
			sum := 0
			for _, step := range d.Steps {
				if step.Minutes < 5 || step.Text == "" {
					t.Errorf("%d minutes, day %d: step %+v", minutes, d.Day, step)
				}
				sum += step.Minutes
			}
			// A learning day fits exactly. Days with a fixed exercise may be a little longer.
			if learning := d.Steps[0].Kind == "read"; (learning && minutes >= 20 && sum != minutes) || (!learning && d.Day != 7 && sum > max(minutes, 20)+15) {
				t.Errorf("%d minutes: day %d takes %d", minutes, d.Day, sum)
			}
		}
		if a, b := s.DailyPlan[0].Steps[0].Text, s.DailyPlan[1].Steps[0].Text; !strings.Contains(a, "History") || !strings.Contains(b, "Constitution") {
			t.Errorf("the second day must take the next weak topic: %q, %q", a, b)
		}
	}
}

func TestFindingsAndGoal(t *testing.T) {
	ask := func(st contracts.LearnerStats, goal contracts.Goal, lang string) Strategy {
		s, err := (Coach{}).Strategy(context.Background(), StrategyRequest{Stats: st, Goal: goal, Language: lang})
		if err != nil {
			t.Fatal(err)
		}
		return s
	}
	for _, lang := range []string{"en", "bn"} {
		s := ask(busy, contracts.Goal{Score: 120, Minutes: 60, DaysLeft: 98}, lang)
		levels := ""
		for _, f := range s.Findings {
			levels += f.Level + " "
			if strings.Contains(f.Title+f.Value+f.Detail+f.Action, "%!") || strings.Contains(f.Detail+f.Action, "%%") {
				t.Errorf("a broken number in %+v", f)
			}
		}
		if len(s.Findings) != 8 || strings.Contains(levels, "watch bad") || strings.Contains(levels, "good bad") {
			t.Errorf("%s: %d findings in the order %s", lang, len(s.Findings), levels)
		}
		if s.Goal.PerWeek != 3 || s.Goal.Now != 77.4 { // 42.6 marks in 14 weeks
			t.Errorf("goal = %+v", s.Goal)
		}
		if lang == "bn" && strings.ContainsAny(s.Note+s.Goal.Text, "0123456789") {
			t.Errorf("Latin digits in a Bangla text: %s", s.Note)
		}
	}
	if g := ask(busy, contracts.Goal{Score: 120, DaysLeft: -1}, "en").Goal; g.PerWeek != 0 || !strings.Contains(g.Text, "exam date") {
		t.Errorf("without a date: %+v", g)
	}
	for days, want := range map[int]string{0: "today", 3: "few days", 7: "7 days are left"} {
		if g := ask(busy, contracts.Goal{Score: 120, DaysLeft: days}, "en").Goal; !strings.Contains(g.Text, want) {
			t.Errorf("%d days: %+v", days, g)
		}
	}
	for marks, want := range map[float64]string{0: "0", 0.04: "0", 2.5: "+2.5", -8: "−8"} {
		if got := signed(marks); got != want {
			t.Errorf("signed(%v) = %s", marks, got)
		}
	}
	if g := ask(busy, contracts.Goal{Score: 70, DaysLeft: 10}, "en").Goal; !strings.Contains(g.Text, "reached") {
		t.Errorf("target reached: %+v", g)
	}
	if g := ask(busy, contracts.Goal{Score: 180, DaysLeft: 14}, "en").Goal; !strings.Contains(g.Text, "steep") {
		t.Errorf("an impossible target must be named: %+v", g)
	}
}

// Without an AI service a typed question still gets an answer with the learner's own numbers.
func TestCoachAnswersQuestions(t *testing.T) {
	for question, want := range map[string]struct{ text, mode string }{
		"Should I guess more?":               {"8 of your 40 guesses", ""},
		"I am too slow. What can I do?":      {"time was over", contracts.ModeQuickRun},
		"What should I do today?":            {"History", contracts.ModeDailyPractice},
		"I work full time and have one hour": {"60 minutes of study a day", contracts.ModeDailyPractice},
		"আমি চাকরি করি, দিনে এক ঘণ্টা সময় পাই": {"৬০ মিনিট", contracts.ModeDailyPractice},
		"কোন বিষয় আমার সবচেয়ে দুর্বল?":        {"বাংলাদেশ বিষয়াবলি", contracts.ModeDailyPractice},
		"পড়া মনে থাকে না, কী করব?":             {"১২টি প্রশ্ন", "cards"},
		"Tell me something, please":        {"You lose the most marks through", contracts.ModeDailyPractice},
		"How do I use past BCS questions?": {"again and again", contracts.ModePastBCS},
	} {
		lang := "en"
		if strings.Contains(question, "া") {
			lang = "bn"
		}
		r, err := (Coach{}).Ask(context.Background(), AskRequest{StrategyRequest{Stats: busy, Goal: contracts.Goal{Score: 120, Minutes: 60, DaysLeft: 98}, Language: lang}, question})
		if err != nil || !strings.Contains(r.Answer, want.text) || r.Mode != want.mode || !readable(r.Answer, maxLetter) {
			t.Errorf("%s\n got %+v, %v", question, r, err)
		}
	}
}

// Gemini writes the answer, but the exercise next to it comes from our code.
func TestGeminiAnswersQuestions(t *testing.T) {
	var body struct {
		Input string `json:"input"`
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewDecoder(r.Body).Decode(&body)
		_, _ = io.WriteString(w, reply("completed", `{"answer":"From Gemini.","mode":"full_mock"}`))
	}))
	defer srv.Close()
	r, err := NewGemini(srv.URL, "k", "m").Ask(context.Background(), AskRequest{StrategyRequest{Stats: busy, Goal: contracts.Goal{Score: 120, DaysLeft: 98}, Language: "en"}, "I am too slow"})
	if err != nil || r.Answer != "From Gemini." || r.Mode != contracts.ModeQuickRun {
		t.Errorf("reply = %+v, %v", r, err)
	}
	if !strings.Contains(body.Input, "I am too slow") || !strings.Contains(body.Input, `"suggestion"`) {
		t.Errorf("input = %s", body.Input)
	}
}

// reply wraps a text the way the Interactions API does.
func reply(status, text string) string {
	b, _ := json.Marshal(map[string]any{"object": "interaction", "status": status, "steps": []any{
		map[string]any{"type": "thought", "content": []any{map[string]any{"type": "text", "text": "ignore me"}}},
		map[string]any{"type": "model_output", "content": []any{map[string]any{"type": "text", "text": text}}},
	}})
	return string(b)
}

const goodAnswer = `{"summary":"s","why_correct":"c","why_wrong":"w","example":"e","memory_tip":"m"}`

func TestGeminiRequestAndAnswer(t *testing.T) {
	var body map[string]any
	var raw string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1beta/interactions" || r.URL.RawQuery != "" || r.Header.Get("x-goog-api-key") != "secret-key" {
			t.Errorf("wrong request: %s?%s", r.URL.Path, r.URL.RawQuery)
		}
		b, _ := io.ReadAll(r.Body)
		raw = string(b)
		_ = json.Unmarshal(b, &body)
		_, _ = io.WriteString(w, reply("completed", goodAnswer))
	}))
	defer srv.Close()
	e, err := NewGemini(srv.URL, "secret-key", "test-model").Explain(context.Background(), ExplainRequest{Question: question, Selected: "A", Language: "bn"})
	if err != nil || e.Example != "e" {
		t.Fatalf("answer %+v, error %v", e, err)
	}
	if body["model"] != "test-model" || body["store"] != false || !strings.Contains(body["system_instruction"].(string), "Bangla") {
		t.Errorf("body = %v", body)
	}
	if !strings.Contains(raw, `"thinking_level":"medium"`) {
		t.Error("without some thinking the small model writes garbled Bangla")
	}
	if strings.Contains(raw, "secret-key") {
		t.Error("the key must be in the header only")
	}
}

// The first live answers called the learner "তুমি", invented a book title and advised a
// 200-mark mock exam that the app does not have. These instructions prevent that.
func TestGeminiInstructions(t *testing.T) {
	var body struct {
		Rules string `json:"system_instruction"`
		Input string `json:"input"`
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewDecoder(r.Body).Decode(&body)
		_, _ = io.WriteString(w, reply("completed", goodAnswer)) // the plan call fails on it, which does not matter here
	}))
	defer srv.Close()
	g, ctx := NewGemini(srv.URL, "k", "m"), context.Background()
	expect := func(name, text string, parts ...string) {
		t.Helper()
		for _, part := range parts {
			if !strings.Contains(text, part) {
				t.Errorf("%s: %q is missing in %s", name, part, text)
			}
		}
	}
	_, _ = g.Explain(ctx, ExplainRequest{Question: question, Selected: "A", Language: "bn"})
	expect("Bangla", body.Rules, `only as "আপনি"`, "never like a translation", "Do not name books, people")
	_, _ = g.Explain(ctx, ExplainRequest{Question: question, Selected: "A", Language: "en"})
	expect("English", body.Rules, "Latin letters")
	if strings.Contains(body.Rules, "আপনি") {
		t.Error("the English instructions contain the Bangla rule")
	}
	_, _ = g.Strategy(ctx, StrategyRequest{Stats: stats, Language: "bn"})
	expect("plan", body.Input, "Full Mock Exam", "Mistake Vault", "Grammar", "৪০%")
}

func TestGeminiRefusesBadAnswers(t *testing.T) {
	for name, c := range map[string]struct {
		status int
		body   string
	}{
		"quota error":     {429, `{}`},
		"cut off":         {200, reply("incomplete", goodAnswer)},
		"not JSON":        {200, reply("completed", "Sure! Here is your answer")},
		"missing field":   {200, reply("completed", `{"summary":"s"}`)},
		"rambling field":  {200, reply("completed", strings.Replace(goodAnswer, `"s"`, `"`+strings.Repeat("Good luck! ", 60)+`"`, 1))},
		"broken response": {200, `<html>`},
		"foreign letters": {200, reply("completed", strings.Replace(goodAnswer, `"s"`, `"নেগেティブ মার্কিং"`, 1))}, // seen on the live site
	} {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(c.status)
			_, _ = io.WriteString(w, c.body)
		}))
		if _, err := NewGemini(srv.URL, "k", "m").Explain(context.Background(), ExplainRequest{Question: question, Selected: "A"}); err == nil {
			t.Errorf("%s: expected an error", name)
		}
		srv.Close()
	}
}

// On the live site Gemini said that a guess rate of 39% was below 33% and left out a weak
// subject. Now our code decides and Gemini only writes the text around the facts.
func TestGeminiCannotChangeTheFacts(t *testing.T) {
	st := stats
	st.Guess.Advice = "keep"
	request := StrategyRequest{Stats: st, Language: "en"}
	facts, _ := Coach{}.Strategy(context.Background(), request)
	answer := func(advice, tasks int) string {
		b, _ := json.Marshal(map[string]any{"headline": "AI headline", "note": "AI note", "exam_tactic": "Always guess!", "strengths": []string{"Everything"},
			"advice": slices.Repeat([]string{"AI advice."}, advice), "tasks": slices.Repeat([]string{"AI task."}, tasks)})
		return string(b)
	}
	text := answer(len(facts.Weaknesses), 7)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, reply("completed", text)) }))
	defer srv.Close()
	g := NewGemini(srv.URL, "k", "m")
	plan, err := g.Strategy(context.Background(), request)
	if err != nil || plan.Headline != "AI headline" || plan.Note != "AI note" || plan.DailyPlan[0].Task != "AI task." {
		t.Fatalf("the text must come from Gemini: %+v, %v", plan, err)
	}
	if plan.Goal != facts.Goal || !slices.Equal(plan.Findings, facts.Findings) || !slices.Equal(plan.DailyPlan[0].Steps, facts.DailyPlan[0].Steps) {
		t.Errorf("Gemini changed the goal, a finding or a step: %+v", plan)
	}
	if plan.ExamTactic != facts.ExamTactic || !slices.Equal(plan.Strengths, facts.Strengths) || plan.DailyPlan[6].Focus != facts.DailyPlan[6].Focus || plan.DailyPlan[0].Topic != facts.DailyPlan[0].Topic {
		t.Errorf("Gemini changed a fact: %+v", plan)
	}
	for i, w := range plan.Weaknesses {
		if w.Title != facts.Weaknesses[i].Title || w.Detail != facts.Weaknesses[i].Detail+" AI advice." {
			t.Errorf("weak subject %d = %+v", i, w)
		}
	}
	text = answer(1, 6) // texts are missing
	if _, err := g.Strategy(context.Background(), request); err == nil {
		t.Error("an incomplete plan must be refused")
	}
}

// The free service often says "503, overloaded" and works again a moment later.
func TestGeminiTriesTwice(t *testing.T) {
	for name, c := range map[string]struct {
		failures, calls int
		works           bool
	}{
		"short overload": {1, 2, true},
		"long overload":  {9, 2, false}, // the learner must not wait for a third try
	} {
		calls := 0
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			if calls++; calls <= c.failures {
				w.WriteHeader(http.StatusServiceUnavailable)
				return
			}
			_, _ = io.WriteString(w, reply("completed", goodAnswer))
		}))
		_, err := NewGemini(srv.URL, "k", "m").Explain(context.Background(), ExplainRequest{Question: question, Selected: "A"})
		if (err == nil) != c.works || calls != c.calls {
			t.Errorf("%s: %d calls, error %v", name, calls, err)
		}
		srv.Close()
	}
}

// fake is a provider whose answer the test controls.
type fake struct {
	err   error
	calls int
}

func (f *fake) Name() string { return "fake" }
func (f *fake) Explain(context.Context, ExplainRequest) (Explanation, error) {
	f.calls++
	return Explanation{Summary: "from fake"}, f.err
}
func (f *fake) Strategy(context.Context, StrategyRequest) (Strategy, error) { return Strategy{}, f.err }
func (f *fake) Ask(context.Context, AskRequest) (Reply, error)              { return Reply{}, f.err }

func TestChainFallsBackAndRecovers(t *testing.T) {
	f := &fake{err: errors.New("down")}
	c := NewChain(f)
	ask := func() string {
		_, origin, err := run(context.Background(), c, true, func(p Provider) (Explanation, error) {
			return p.Explain(context.Background(), ExplainRequest{Question: question, Selected: "A", Language: "en"})
		})
		if err != nil {
			t.Fatal(err)
		}
		return origin
	}
	for range 5 {
		if ask() != "coach" {
			t.Fatal("the coach must answer when the provider fails")
		}
	}
	if f.calls != maxFailures {
		t.Errorf("provider was asked %d times; the breaker must stop after %d", f.calls, maxFailures)
	}
	c.openUntil, f.err = time.Now().Add(-time.Second), nil // one minute later the provider works again
	if ask() != "fake" {
		t.Error("the provider must be used again after the pause")
	}
	if _, origin, _ := run(context.Background(), NewChain(nil), true, func(p Provider) (Explanation, error) {
		return p.Explain(context.Background(), ExplainRequest{Question: question, Selected: "A", Language: "en"})
	}); origin != "coach" {
		t.Error("without a key the coach answers")
	}
}

// On the live site a Bangla plan once had English tips. Such a text is refused, and the
// built-in coach answers in the right language.
func TestPlanInTheWrongLanguageIsRefused(t *testing.T) {
	facts, _ := Coach{}.Strategy(context.Background(), StrategyRequest{Stats: stats, Language: "bn"})
	send := func(advice string) error {
		b, _ := json.Marshal(map[string]any{"headline": "আজই শুরু করুন।", "note": "আপনি ভালো করছেন।",
			"advice": slices.Repeat([]string{advice}, len(facts.Weaknesses)), "tasks": slices.Repeat([]string{"আজ মন দিয়ে পড়ুন।"}, 7)})
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, reply("completed", string(b))) }))
		defer srv.Close()
		_, err := NewGemini(srv.URL, "k", "m").Strategy(context.Background(), StrategyRequest{Stats: stats, Language: "bn"})
		return err
	}
	if err := send("Learn the founding years of the United Nations."); err == nil {
		t.Error("English tips in a Bangla plan must be refused")
	}
	if err := send("Subject-Verb Agreement ও Preposition-এর নিয়মগুলো শিখুন।"); err != nil {
		t.Errorf("a Bangla text with English terms is fine: %v", err)
	}
	if !speaks("en", "Learn the samas rules.") || speaks("en", "সমাস শিখুন।") {
		t.Error("the same check must work for English")
	}
}
