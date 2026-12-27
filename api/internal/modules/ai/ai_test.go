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
	expect("Bangla", body.Rules, `only as "আপনি"`, "Do not name books, people")
	_, _ = g.Explain(ctx, ExplainRequest{Question: question, Selected: "A", Language: "en"})
	expect("English", body.Rules, "Latin letters")
	if strings.Contains(body.Rules, "আপনি") {
		t.Error("the English instructions contain the Bangla rule")
	}
	_, _ = g.Strategy(ctx, StrategyRequest{Stats: stats, Language: "bn"})
	expect("plan", body.Input, "পূর্ণাঙ্গ মডেল টেস্ট", "ভুলের ভাণ্ডার", "Grammar", "40%")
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
		b, _ := json.Marshal(map[string]any{"headline": "AI headline", "exam_tactic": "Always guess!", "strengths": []string{"Everything"},
			"advice": slices.Repeat([]string{"AI advice."}, advice), "tasks": slices.Repeat([]string{"AI task."}, tasks)})
		return string(b)
	}
	text := answer(len(facts.Weaknesses), 7)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, reply("completed", text)) }))
	defer srv.Close()
	g := NewGemini(srv.URL, "k", "m")
	plan, err := g.Strategy(context.Background(), request)
	if err != nil || plan.Headline != "AI headline" || plan.DailyPlan[0].Task != "AI task." {
		t.Fatalf("the text must come from Gemini: %+v, %v", plan, err)
	}
	if plan.ExamTactic != facts.ExamTactic || !slices.Equal(plan.Strengths, facts.Strengths) || plan.DailyPlan[6].Focus != facts.DailyPlan[6].Focus {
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
