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

// finishTally fills the values that follow from the counts.
func finishTally(t *contracts.Tally) {
	t.Accuracy = ratio(t.Correct, t.Total) // skipped questions count as not known
	// Marks at Stake: marks this subject would probably cost in the 200-mark exam.
	t.MarksAtStake = math.Round(float64(t.SyllabusMarks)*(1-t.Accuracy)*10) / 10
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
