package insight

import (
	"math"
	"testing"
	"time"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

func TestRollUpRanksByMarksAtStake(t *testing.T) {
	subjects, topics := RollUp([]contracts.Tally{
		{SubjectID: 1, Subject: "Small", Topic: "a", SyllabusMarks: 10, Total: 10, Correct: 2, Wrong: 8},
		{SubjectID: 2, Subject: "Big", Topic: "b", SyllabusMarks: 30, Total: 4, Correct: 2, Wrong: 1, Skipped: 1},
		{SubjectID: 2, Subject: "Big", Topic: "c", SyllabusMarks: 30, Total: 6, Correct: 3, Wrong: 3},
	})
	// Big: 5 right and 4 wrong of 10 bring 30 x (5 - 2) / 10 = 9 of 30 marks, so 21 are missing.
	// Small: 2 right and 8 wrong even cost 2 marks: 12 are missing. It is weaker, but it counts less.
	if subjects[0].Subject != "Big" || subjects[0].MarksAtStake != 21 || subjects[0].Total != 10 || subjects[0].Skipped != 1 {
		t.Errorf("first subject = %+v", subjects[0])
	}
	if subjects[1].MarksAtStake != 12 || subjects[1].Accuracy != 0.2 {
		t.Errorf("second subject = %+v", subjects[1])
	}
	if topics[0].Topic != "a" || topics[0].MarksAtStake != 0 {
		t.Errorf("weakest topic = %+v", topics[0])
	}
}

func TestGuessReport(t *testing.T) {
	base := guessCounts{MarksCorrect: 100, MarksWrong: 50, Score: 2000}
	cases := []struct {
		name             string
		guesses, correct int
		net              int
		advice           string
	}{
		{"too few to judge", 4, 0, -200, "none"},
		{"good guesses", 10, 6, 400, "keep"},
		{"bad guesses", 10, 1, -350, "skip"},
		{"near one in three", 9, 3, 0, "narrow"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			g := base
			g.Guesses, g.GuessCorrect, g.Net = c.guesses, c.correct, c.net
			r := g.report()
			if r.Advice != c.advice || r.NetMarks != float64(c.net)/100 || r.ScoreIfSkipped != 20-float64(c.net)/100 {
				t.Errorf("report = %+v", r)
			}
			if r.BreakEven != 0.3333 {
				t.Errorf("break-even = %v, want one in three", r.BreakEven)
			}
		})
	}
}

func TestStreak(t *testing.T) {
	today := time.Date(2026, 12, 26, 0, 0, 0, 0, time.UTC)
	ago := func(days ...int) (out []time.Time) {
		for _, d := range days {
			out = append(out, today.AddDate(0, 0, -d))
		}
		return out
	}
	for name, c := range map[string]struct {
		days []time.Time
		want int
	}{
		"no exams":              {nil, 0},
		"today only":            {ago(0), 1},
		"three days":            {ago(0, 1, 2), 3},
		"not yet today":         {ago(1, 2), 2},
		"a gap ends the streak": {ago(0, 1, 3, 4), 2},
		"too long ago":          {ago(2, 3), 0},
	} {
		if got := Streak(c.days, today); got != c.want {
			t.Errorf("%s: got %d, want %d", name, got, c.want)
		}
	}
}

func TestProject(t *testing.T) {
	// 60 of 100 right and 30 wrong: per question 0.6 - 0.5 x 0.3 = 0.45 marks. 0.45 x 100 marks = 45.
	big := []contracts.Tally{{SubjectID: 1, SyllabusMarks: 100, Total: 100, Correct: 60, Wrong: 30, Skipped: 10}}
	p := Project(big)
	if p.Score != 45 || p.Marks != 100 || p.Subjects != 1 || p.Low >= 45 || p.High <= 45 {
		t.Errorf("projection = %+v", p)
	}
	// The same results from only ten questions leave more doubt.
	small := Project([]contracts.Tally{{SubjectID: 1, SyllabusMarks: 100, Total: 10, Correct: 6, Wrong: 3, Skipped: 1}})
	if small.Score != 45 || small.High-small.Low <= p.High-p.Low {
		t.Errorf("few answers must give a wider range: %+v and %+v", small, p)
	}
	// A bad result never goes below zero, and a perfect short one still has a range.
	if bad := Project([]contracts.Tally{{SyllabusMarks: 30, Total: 5, Wrong: 5}}); bad.Score != 0 || bad.Low != 0 {
		t.Errorf("all wrong = %+v", bad)
	}
	if good := Project([]contracts.Tally{{SyllabusMarks: 30, Total: 3, Correct: 3}}); good.Score != 30 || good.High != 30 || good.Low > 25 {
		t.Errorf("three right answers = %+v", good)
	}
	if none := Project(nil); none != (Projection{}) {
		t.Errorf("no exams = %+v", none)
	}
}

// What a learner gets and what is missing must add up to the full marks of all subjects.
func TestScoreAndStakeAddUp(t *testing.T) {
	subjects, _ := RollUp([]contracts.Tally{
		{SubjectID: 1, SyllabusMarks: 30, Total: 12, Correct: 7, Wrong: 4, Skipped: 1},
		{SubjectID: 2, SyllabusMarks: 25, Total: 8, Correct: 2, Wrong: 3, Skipped: 3},
	})
	missing := subjects[0].MarksAtStake + subjects[1].MarksAtStake
	if got := Project(subjects).Score + missing; math.Abs(got-55) > 0.11 { // each number is rounded to one decimal
		t.Errorf("score and marks at stake give %v, want 55", got)
	}
}

func TestCompareWithEarlierExams(t *testing.T) {
	now := []contracts.Tally{{SubjectID: 1, TopicID: 5, Accuracy: 0.8}, {SubjectID: 1, TopicID: 6, Accuracy: 0.4}}
	compare(now, []contracts.Tally{{SubjectID: 1, TopicID: 5, Accuracy: 0.5}})
	if now[0].Before == nil || *now[0].Before != 0.5 || now[1].Before != nil {
		t.Errorf("compared = %+v", now)
	}
}
