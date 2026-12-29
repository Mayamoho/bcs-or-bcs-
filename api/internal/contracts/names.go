package contracts

import (
	"slices"
	"strings"
	"unicode"
)

// titles stand before very many names in Bangladesh, so they say nothing about a person.
var titles = []string{"md", "md.", "mohammad", "mohammed", "muhammad", "mst.", "মো.", "মোঃ", "মোহাম্মদ", "মুহাম্মদ", "মোছা.", "মোছাঃ"}

// ShortName turns "Md. Rahim Uddin" into "Rahim U.", so other learners never see a full name.
// The leaderboard and the challenges use it.
func ShortName(name string) string {
	words := strings.Fields(name)
	if len(words) > 2 && slices.Contains(titles, strings.ToLower(words[0])) {
		words = words[1:]
	}
	if len(words) == 0 {
		return "?"
	}
	if len(words) == 1 {
		return words[0]
	}
	initial := ""
	for i, r := range words[len(words)-1] {
		if i > 0 && !unicode.IsMark(r) { // a Bangla vowel sign belongs to its letter
			break
		}
		initial += string(r)
	}
	return words[0] + " " + initial + "."
}
