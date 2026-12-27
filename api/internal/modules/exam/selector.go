package exam

import (
	"cmp"
	"math/rand/v2"
	"slices"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// Selector picks the questions of an exam. Each exam mode uses one version of it
// (the Strategy pattern), so a new mode needs a new selector and nothing else.
type Selector interface {
	Pick(count int) []int64
}

// bankSelector spreads questions over the subjects by their official marks.
type bankSelector struct {
	index    []contracts.QuestionRef // every usable question
	subjects []contracts.Subject     // in syllabus order
	seen     map[int64]int           // how often this learner saw a question lately
	only     int                     // one subject ID, or 0 for all
	topic    int                     // questions of this topic come first; the rest of the subject fills the exam
}

// Pick returns question IDs grouped by subject in syllabus order.
func (s bankSelector) Pick(count int) []int64 {
	pool := map[int][]int64{}  // subject ID -> its questions
	wanted := map[int64]bool{} // questions of the chosen topic
	for _, q := range s.index {
		if s.only == 0 || q.SubjectID == s.only {
			pool[q.SubjectID] = append(pool[q.SubjectID], q.ID)
			wanted[q.ID] = s.topic != 0 && q.TopicID == s.topic
		}
	}
	weights, available := make([]int, len(s.subjects)), make([]int, len(s.subjects))
	for i, sub := range s.subjects {
		available[i] = len(pool[sub.ID])
		weights[i] = sub.SyllabusMarks
		if s.only != 0 {
			weights[i] = 1 // the weight is not important when there is one subject
		}
	}
	var picked []int64
	for i, n := range Share(count, weights, available) {
		ids := pool[s.subjects[i].ID]
		rand.Shuffle(len(ids), func(a, b int) { ids[a], ids[b] = ids[b], ids[a] })
		// A stable sort keeps the random order between questions seen equally often.
		slices.SortStableFunc(ids, func(a, b int64) int {
			if wanted[a] != wanted[b] { // the chosen topic goes first
				if wanted[a] {
					return -1
				}
				return 1
			}
			return cmp.Compare(s.seen[a], s.seen[b])
		})
		chosen := ids[:n]
		rand.Shuffle(n, func(a, b int) { chosen[a], chosen[b] = chosen[b], chosen[a] }) // hide which ones are new
		picked = append(picked, chosen...)
	}
	return picked
}

// fixedSelector returns a list that was already prepared, such as vault questions.
type fixedSelector []int64

// Pick returns at most count questions.
func (s fixedSelector) Pick(count int) []int64 { return s[:min(count, len(s))] }

// Share divides count places by weight without giving a subject more questions
// than it has. It uses the largest remainder method: everyone gets the whole part
// of their fair share first, then the biggest fractions get the places left over.
// Places a small subject cannot fill go to the others in the next round.
func Share(count int, weights, available []int) []int {
	out := make([]int, len(weights))
	for count > 0 {
		total := 0 // weight of all subjects that still have questions
		for i, w := range weights {
			if out[i] < available[i] {
				total += max(w, 1) // a weight of 0 may still fill empty places
			}
		}
		if total == 0 {
			break // the bank is used up, so the exam becomes shorter
		}
		type part struct{ i, rest int }
		var parts []part
		round := count // places to divide in this round
		for i, w := range weights {
			if out[i] >= available[i] {
				continue
			}
			share := round * max(w, 1)
			give := min(share/total, available[i]-out[i])
			out[i] += give
			count -= give
			if out[i] < available[i] {
				parts = append(parts, part{i, share % total})
			}
		}
		slices.SortStableFunc(parts, func(a, b part) int { return cmp.Compare(b.rest, a.rest) })
		for _, p := range parts {
			if count == 0 {
				break
			}
			// Only true remainders count here; a capped subject's places are shared
			// again by weight in the next round.
			if p.rest > 0 {
				out[p.i]++
				count--
			}
		}
	}
	return out
}
