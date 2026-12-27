// Package exam owns exam rules, running attempts, the timer and marking.
package exam

import "math"

// Rules are the marking rules an attempt keeps from its start to its end.
// Marks are stored x100, so 0.5 marks is the whole number 50.
type Rules struct {
	MarksCorrect int // for a correct answer
	MarksWrong   int // taken away for a wrong answer
	PassPercent  int
}

// Outcome is the result of marking.
type Outcome struct {
	Correct    int
	Wrong      int
	Skipped    int
	Score      int     // x100, can be below zero
	Percentage float64 // never below zero, two decimals
	Passed     bool
}

// Mark applies the rules: +1 for correct, -0.5 for wrong and 0 for no answer by
// default. Whole numbers are used until the last step, so nothing is rounded.
func Mark(answers []Answer, r Rules) Outcome {
	var o Outcome
	for _, a := range answers {
		switch {
		case a.Selected == nil:
			o.Skipped++
		case *a.Selected == a.Correct:
			o.Correct++
		default:
			o.Wrong++
		}
	}
	o.Score = o.Correct*r.MarksCorrect - o.Wrong*r.MarksWrong
	full := len(answers) * r.MarksCorrect
	if full == 0 {
		return o
	}
	o.Percentage = math.Round(float64(max(o.Score, 0))*10000/float64(full)) / 100
	// Compare whole numbers, so exactly 50% is always a pass at a pass mark of 50.
	o.Passed = o.Score*100 >= r.PassPercent*full
	return o
}
