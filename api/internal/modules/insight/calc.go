// Package insight reads finished exams and turns them into results and advice.
// It never changes data (the read side of a simple CQRS split).
package insight

import (
	"cmp"
	"math"
	"slices"
	"time"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// minGuesses is the smallest number of guesses that allows honest advice.
const minGuesses = 5

// ratio returns part / whole with 4 decimals, and 0 when there is nothing.
func ratio(part, whole int) float64 {
	if whole == 0 {
		return 0
	}
	return math.Round(float64(part)*10000/float64(whole)) / 10000
}

// realPenalty is what a wrong answer costs in the real preliminary, whatever an admin has set
// for the exams of the app.
const realPenalty = 0.5

// expected is the score of a subject in the real exam if the learner goes on like this.
func expected(t contracts.Tally) float64 {
	if t.Total == 0 {
		return 0
	}
	return float64(t.SyllabusMarks) * (float64(t.Correct) - realPenalty*float64(t.Wrong)) / float64(t.Total)
}

// finishTally fills the values that follow from the counts.
func finishTally(t *contracts.Tally) {
	t.Accuracy = ratio(t.Correct, t.Total) // skipped questions count as not known
	// Marks at Stake: what is missing to full marks in the 200-mark exam. Expected marks and
	// marks at stake add up to the marks of the subject, so the numbers explain each other.
	t.MarksAtStake = math.Round((float64(t.SyllabusMarks)-expected(*t))*10) / 10
}

// RollUp adds topic counts together per subject. Subjects with most marks at
// stake come first, and topics with the lowest accuracy come first.
func RollUp(topics []contracts.Tally) (subjects, sorted []contracts.Tally) {
	at := map[int]int{} // subject ID -> position in subjects
	for _, t := range topics {
		i, ok := at[t.SubjectID]
		if !ok {
			i = len(subjects)
			at[t.SubjectID] = i
			subjects = append(subjects, contracts.Tally{SubjectID: t.SubjectID, Subject: t.Subject, SubjectBn: t.SubjectBn, SyllabusMarks: t.SyllabusMarks})
		}
		s := &subjects[i]
		s.Total, s.Correct, s.Wrong, s.Skipped = s.Total+t.Total, s.Correct+t.Correct, s.Wrong+t.Wrong, s.Skipped+t.Skipped
	}
	for i := range subjects {
		finishTally(&subjects[i])
	}
	sorted = slices.Clone(topics)
	for i := range sorted {
		sorted[i].SyllabusMarks = 0 // marks are official for subjects only
		finishTally(&sorted[i])
	}
	slices.SortStableFunc(subjects, func(a, b contracts.Tally) int { return cmp.Compare(b.MarksAtStake, a.MarksAtStake) })
	slices.SortStableFunc(sorted, func(a, b contracts.Tally) int {
		return cmp.Or(cmp.Compare(a.Accuracy, b.Accuracy), cmp.Compare(b.Total, a.Total))
	})
	return subjects, sorted
}

// compare writes into now how good the learner was in earlier exams. Topics and subjects
// that did not appear earlier stay without a comparison.
func compare(now, earlier []contracts.Tally) {
	type place struct{ subject, topic int }
	was := map[place]float64{}
	for _, t := range earlier {
		was[place{t.SubjectID, t.TopicID}] = t.Accuracy
	}
	for i, t := range now {
		if share, ok := was[place{t.SubjectID, t.TopicID}]; ok {
			now[i].Before = &share
		}
	}
}

// Projection estimates the score in the real 200-mark exam.
type Projection struct {
	Score    float64 `json:"score"`
	Low      float64 `json:"low"` // in 8 of 10 cases the score is between low and high
	High     float64 `json:"high"`
	Subjects int     `json:"subjects"` // how many subjects the estimate knows
	Marks    int     `json:"marks"`    // their marks; the rest of the 200 counts as zero
}

// eightOfTen is the width of a range that holds 80% of a normal distribution.
const eightOfTen = 1.28

// Project expects in every subject the same result per question as in the practice so far.
// The range has two reasons: few practice answers say little, and the real exam has its own
// good and bad luck.
func Project(subjects []contracts.Tally) Projection {
	var out Projection
	var score, variance float64
	for _, s := range subjects {
		if s.Total == 0 || s.SyllabusMarks == 0 {
			continue
		}
		out.Subjects, out.Marks = out.Subjects+1, out.Marks+s.SyllabusMarks
		n, marks := float64(s.Total), float64(s.SyllabusMarks)
		score += expected(s)
		// Half an extra answer of each kind: three right answers out of three do not prove
		// that every further answer will be right.
		right, wrong := (float64(s.Correct)+0.5)/(n+1.5), (float64(s.Wrong)+0.5)/(n+1.5)
		mean := right - realPenalty*wrong
		spread := right + realPenalty*realPenalty*wrong - mean*mean
		variance += marks*marks*spread/n + marks*spread
	}
	width := eightOfTen * math.Sqrt(variance)
	limit := func(v float64) float64 { return math.Round(min(max(v, 0), float64(out.Marks))*10) / 10 }
	out.Score, out.Low, out.High = limit(score), limit(score-width), limit(score+width)
	return out
}

// guessCounts are the raw numbers behind the Guess Coach.
type guessCounts struct {
	Guesses, GuessCorrect int
	Sure, SureCorrect     int
	Net                   int // marks x100 earned by guesses
	Score                 int // marks x100 of the whole exam or period
	MarksCorrect          int // current rule x100
	MarksWrong            int // current rule x100
}

// GuessReport says what guessing earned and what to do next. A guess with chance p
// is worth p*right - (1-p)*wrong marks. That is zero at p = wrong / (right + wrong),
// which is one in three with +1 and -0.5.
func (g guessCounts) report() contracts.GuessReport {
	r := contracts.GuessReport{
		Guesses: g.Guesses, GuessCorrect: g.GuessCorrect, GuessAccuracy: ratio(g.GuessCorrect, g.Guesses),
		SureAnswers: g.Sure, SureCorrect: g.SureCorrect, SureAccuracy: ratio(g.SureCorrect, g.Sure),
		NetMarks: float64(g.Net) / 100, ScoreIfSkipped: float64(g.Score-g.Net) / 100,
		BreakEven: ratio(g.MarksWrong, g.MarksCorrect+g.MarksWrong), Advice: "none",
	}
	if g.Guesses < minGuesses {
		return r // too few guesses to say anything
	}
	switch margin := r.GuessAccuracy - r.BreakEven; {
	case margin >= 0.05:
		r.Advice = "keep" // guessing earns marks
	case margin <= -0.05:
		r.Advice = "skip" // guessing loses marks
	default:
		r.Advice = "narrow" // guess only after removing two options
	}
	return r
}

// Streak counts days in a row with a finished exam, up to today or yesterday.
// Yesterday still counts, because today is not over yet. days is newest first.
func Streak(days []time.Time, today time.Time) int {
	if len(days) == 0 || days[0].Before(today.AddDate(0, 0, -1)) {
		return 0
	}
	n := 1
	for i := 1; i < len(days) && days[i].Equal(days[i-1].AddDate(0, 0, -1)); i++ {
		n++
	}
	return n
}
