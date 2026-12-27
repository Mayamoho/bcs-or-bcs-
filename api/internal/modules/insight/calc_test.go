package insight

import (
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
	// Big: 30 x 0.5 = 15 marks. Small: 10 x 0.8 = 8 marks, although it is weaker.
	if subjects[0].Subject != "Big" || subjects[0].MarksAtStake != 15 || subjects[0].Total != 10 || subjects[0].Skipped != 1 {
		t.Errorf("first subject = %+v", subjects[0])
	}
	if subjects[1].MarksAtStake != 8 || subjects[1].Accuracy != 0.2 {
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
