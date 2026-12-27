package exam

import (
	"math/rand/v2"
	"slices"
	"testing"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
)

// standard is the marking of the brief: +1, -0.5, pass at 50%.
var standard = Rules{MarksCorrect: 100, MarksWrong: 50, PassPercent: 50}

// paper builds answers with the given counts.
func paper(correct, wrong, skipped int) []Answer {
	a, b := "A", "B"
	var out []Answer
	for range correct {
		out = append(out, Answer{Correct: "A", Selected: &a})
	}
	for range wrong {
		out = append(out, Answer{Correct: "A", Selected: &b})
	}
	for range skipped {
		out = append(out, Answer{Correct: "A"})
	}
	return out
}

func TestMark(t *testing.T) {
	cases := []struct {
		name                    string
		correct, wrong, skipped int
		score                   int
		percentage              float64
		passed                  bool
	}{
		{"example from the requirements", 36, 9, 5, 3150, 63, true},
		{"everything correct", 50, 0, 0, 5000, 100, true},
		{"everything skipped scores zero", 0, 0, 50, 0, 0, false},
		{"everything wrong is negative but never below 0%", 0, 50, 0, -2500, 0, false},
		{"exactly the pass mark passes", 50, 0, 50, 5000, 50, true},
		{"half a mark below fails", 50, 1, 49, 4950, 49.5, false},
		{"one wrong answer costs half a mark", 1, 1, 0, 50, 25, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			o := Mark(paper(c.correct, c.wrong, c.skipped), standard)
			if o.Correct != c.correct || o.Wrong != c.wrong || o.Skipped != c.skipped {
				t.Errorf("counts = %+v", o)
			}
			if o.Score != c.score || o.Percentage != c.percentage || o.Passed != c.passed {
				t.Errorf("got score %d, %v%%, passed %v; want %d, %v%%, %v", o.Score, o.Percentage, o.Passed, c.score, c.percentage, c.passed)
			}
		})
	}
	if o := Mark(nil, standard); o.Passed || o.Percentage != 0 {
		t.Errorf("an empty paper must not pass: %+v", o)
	}
}

// The official weights of the ten subjects in the 200-mark preliminary.
var weights = []int{30, 30, 25, 25, 10, 15, 15, 20, 15, 15}

func sum(n []int) (total int) {
	for _, x := range n {
		total += x
	}
	return total
}

func TestShareFollowsTheSyllabus(t *testing.T) {
	plenty := slices.Repeat([]int{1000}, len(weights))
	got := Share(100, weights, plenty)
	for i, n := range got {
		if fair := float64(weights[i]) / 2; float64(n) < fair-1 || float64(n) > fair+1 {
			t.Errorf("subject %d got %d questions, fair share is %.1f", i, n, fair)
		}
	}
	if sum(got) != 100 {
		t.Errorf("total = %d", sum(got))
	}
	if got := Share(200, weights, plenty); !slices.Equal(got, weights) {
		t.Errorf("a 200-question paper must equal the syllabus, got %v", got)
	}
}

func TestShareWithASmallBank(t *testing.T) {
	five := slices.Repeat([]int{5}, len(weights)) // the supplied dataset alone
	if got := Share(100, weights, five); sum(got) != 50 {
		t.Errorf("a bank of 50 must give 50 questions, got %v", got)
	}
	got := Share(50, weights, []int{0, 100, 0, 0, 0, 0, 0, 0, 0, 100})
	if sum(got) != 50 || got[1] <= got[9] {
		t.Errorf("empty subjects must pass their places on by weight, got %v", got)
	}
}

// Random inputs check the promises that must hold for every bank.
func TestShareAlwaysKeepsItsPromises(t *testing.T) {
	for range 3000 {
		n := 1 + rand.IntN(12)
		w, available := make([]int, n), make([]int, n)
		for i := range w {
			w[i], available[i] = rand.IntN(40), rand.IntN(60)
		}
		count := rand.IntN(220)
		got := Share(count, w, available)
		if sum(got) != min(count, sum(available)) {
			t.Fatalf("Share(%d, %v, %v) = %v: wrong total", count, w, available, got)
		}
		for i := range got {
			if got[i] < 0 || got[i] > available[i] {
				t.Fatalf("Share(%d, %v, %v) = %v: subject %d has too many", count, w, available, got, i)
			}
		}
	}
}

func bank(perSubject int) (index []contracts.QuestionRef, subjects []contracts.Subject) {
	id := int64(0)
	for i, w := range weights {
		subjects = append(subjects, contracts.Subject{ID: i + 1, SyllabusMarks: w})
		for range perSubject {
			id++
			index = append(index, contracts.QuestionRef{ID: id, SubjectID: i + 1})
		}
	}
	return index, subjects
}

func TestBankSelector(t *testing.T) {
	index, subjects := bank(30)
	picked := bankSelector{index: index, subjects: subjects}.Pick(100)
	unique := slices.Compact(slices.Sorted(slices.Values(picked)))
	if len(picked) != 100 || len(unique) != 100 {
		t.Fatalf("got %d questions, %d unique", len(picked), len(unique))
	}
	one := bankSelector{index: index, subjects: subjects, only: 3}.Pick(10)
	for _, id := range one {
		if id <= 60 || id > 90 { // subject 3 owns questions 61 to 90
			t.Errorf("question %d is not from subject 3", id)
		}
	}
	if len(one) != 10 {
		t.Errorf("got %d questions for one subject", len(one))
	}
}

func TestSelectorPrefersUnseenQuestions(t *testing.T) {
	index, subjects := bank(20)
	seen := map[int64]int{}
	for id := int64(41); id <= 50; id++ { // half of subject 3 was seen before
		seen[id] = 1
	}
	for range 20 {
		for _, id := range (bankSelector{index: index, subjects: subjects, seen: seen, only: 3}).Pick(10) {
			if seen[id] > 0 {
				t.Fatalf("question %d was repeated although new ones were left", id)
			}
		}
	}
}

func TestCheckLimit(t *testing.T) {
	zero, two := 0, 2
	cfg := func(free, pro *int) Config { return Config{Title: "Exam", FreeDailyLimit: free, ProDailyLimit: pro} }
	cases := []struct {
		name string
		cfg  Config
		pro  bool
		used int
		code string // empty = allowed
	}{
		{"free below the limit", cfg(&two, nil), false, 1, ""},
		{"free at the limit", cfg(&two, nil), false, 2, "PLAN_LIMIT"},
		{"pro only mode", cfg(&zero, nil), false, 0, "PRO_REQUIRED"},
		{"pro is unlimited", cfg(&zero, nil), true, 500, ""},
		{"pro with a limit", cfg(&two, &two), true, 2, "DAILY_LIMIT"},
		{"closed for everyone", cfg(&zero, &zero), true, 0, "MODE_CLOSED"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			code := ""
			if e := apperr.From(c.cfg.checkLimit(c.pro, c.used)); e != nil {
				code = e.Code
			}
			if code != c.code {
				t.Errorf("code = %q, want %q", code, c.code)
			}
		})
	}
}

func TestNewestKeepsTheLatestChange(t *testing.T) {
	a, b, bad := "A", "B", "E"
	got, err := newest([]Change{{Position: 1, Selected: &a, Seq: 5}, {Position: 1, Selected: &b, Seq: 9}, {Position: 1, Selected: &a, Seq: 7}})
	if err != nil || len(got) != 1 || *got[0].Selected != "B" {
		t.Errorf("got %+v, %v", got, err)
	}
	got, _ = newest([]Change{{Position: 1, Guess: true, Seq: 1}})
	if got[0].Guess {
		t.Error("an empty answer cannot be a guess")
	}
	for name, c := range map[string]Change{"option": {Position: 1, Selected: &bad, Seq: 1}, "position": {Position: 0, Seq: 1}, "sequence": {Position: 1}} {
		if _, err := newest([]Change{c}); err == nil {
			t.Errorf("a wrong %s must be refused", name)
		}
	}
}

// A topic with few questions is filled up with the rest of its subject.
func TestTopicComesFirst(t *testing.T) {
	var index []contracts.QuestionRef
	for i := range 20 {
		index = append(index, contracts.QuestionRef{ID: int64(i + 1), SubjectID: 1 + i/15, TopicID: 1 + i/3}) // topic 2 = questions 4 to 6
	}
	subjects := []contracts.Subject{{ID: 1, SyllabusMarks: 30}, {ID: 2, SyllabusMarks: 10}}
	picked := bankSelector{index: index, subjects: subjects, seen: map[int64]int{4: 9, 5: 9, 6: 9}, only: 1, topic: 2}.Pick(10)
	if len(picked) != 10 {
		t.Fatalf("picked %d questions", len(picked))
	}
	found := 0
	for _, id := range picked {
		if id > 15 {
			t.Errorf("question %d is from another subject", id)
		}
		if id >= 4 && id <= 6 {
			found++
		}
	}
	if found != 3 { // although the learner saw them most often
		t.Errorf("%d of 3 questions of the topic", found)
	}
}
