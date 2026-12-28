package quick

import (
	"slices"
	"testing"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// bank returns questions with the IDs from 1 to n.
func bank(n int64) map[int64]contracts.QuestionRef {
	out := map[int64]contracts.QuestionRef{}
	for id := int64(1); id <= n; id++ {
		out[id] = contracts.QuestionRef{ID: id}
	}
	return out
}

func TestChooseOrdersADeck(t *testing.T) {
	cards := map[int64]state{
		1: {Box: 2, Due: true, Order: 9}, 2: {Box: 1, Due: true, Order: 3}, // due, number 2 waits longer
		3: {Box: 4}, // known, comes back later
	}
	mistakes := []int64{4, 5, 6, 7, 8, 9, 1, 99} // 1 has a card already, 99 is not usable
	deck := choose(bank(40), cards, mistakes, FromAll, 10)
	if len(deck) != 10 || !slices.Equal(deck[:2], []int64{2, 1}) || !slices.Equal(deck[2:6], []int64{4, 5, 6, 7}) {
		t.Errorf("due cards, then half mistakes, then new ones: %v", deck)
	}
	if slices.Contains(deck, 3) || slices.Contains(deck, 99) {
		t.Errorf("a card that is not due or not usable: %v", deck)
	}
	if sorted := slices.Sorted(slices.Values(deck)); len(slices.Compact(sorted)) != 10 {
		t.Errorf("a question appears twice: %v", deck)
	}
	// few new questions leave more places for mistakes
	if deck = choose(bank(10), cards, mistakes, FromAll, 9); len(deck) != 9 || !slices.Contains(deck, 10) {
		t.Errorf("small bank: %v", deck)
	}
	// the mistakes deck has nothing else
	if deck = choose(bank(40), cards, mistakes, FromMistakes, 20); !slices.Equal(deck, []int64{1, 4, 5, 6, 7, 8, 9}) {
		t.Errorf("only mistakes: %v", deck)
	}
	if deck = choose(nil, nil, mistakes, FromAll, 5); len(deck) != 0 {
		t.Errorf("no usable questions: %v", deck)
	}
}

func TestScope(t *testing.T) {
	q := contracts.QuestionRef{ID: 1, SubjectID: 3, TopicID: 30, BCS: 46}
	plain := contracts.QuestionRef{ID: 2, SubjectID: 3, TopicID: 30}
	for scope, want := range map[Scope][2]bool{
		{}:                             {true, true},
		{SubjectID: 3}:                 {true, true},
		{SubjectID: 4}:                 {false, false},
		{TopicID: 31}:                  {false, false},
		{From: FromPast}:               {true, false},
		{From: FromPast, BCS: 45}:      {false, false},
		{From: FromPast, SubjectID: 3}: {true, false},
	} {
		if got := [2]bool{scope.has(q), scope.has(plain)}; got != want {
			t.Errorf("%+v: %v, want %v", scope, got, want)
		}
	}
}
