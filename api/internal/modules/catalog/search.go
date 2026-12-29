package catalog

import (
	"cmp"
	"context"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/cache"
)

// Search in the question bank. It forgives spelling in two steps:
//
//  1. Letters that sound the same become one letter (fold), so রবিন্দ্রনাথ finds রবীন্দ্রনাথ.
//  2. A word that is still unknown may differ in one or two letters (distance).
//
// The index is a list of words in memory with the questions they appear in. It needs no
// extension of the database and no second system. A search looks at every word once. Measured on a
// laptop: under 1 ms with our 1,041 questions (8,212 words), about 5 ms with 52,000 questions.

const (
	searchKey  = "catalog:search-version"
	maxWords   = 8               // of one search
	maxLetters = 40              // of one word
	pause      = 5 * time.Second // between two builds of the index
)

// The weight of a place: a word in the question says more than one in the explanation.
const (
	inQuestion    = 8
	inTopic       = 5
	inOption      = 4
	inExplanation = 1
)

// folder writes letters that sound the same in one way. The order matters: signs that belong
// together come first.
var folder = strings.NewReplacer(
	"ড়", "র", "ঢ়", "র", "য়", "য়", "ড়", "র", "ঢ়", "র", // dotted letters: one sign or letter + dot
	"ো", "ো", "ৌ", "ৌ", // vowels that some keyboards write in two halves
	"ণ", "ন", "শ", "স", "ষ", "স", "য", "জ", "ঙ", "ং", "ৎ", "ত",
	"ঈ", "ই", "ঊ", "উ", "ী", "ি", "ূ", "ু", "ঋ", "রি", "ৃ", "রি",
	"্", "", "ঁ", "", "ঃ", "", "\u200c", "", "\u200d", "", // signs that people often leave out
	"০", "0", "১", "1", "২", "2", "৩", "3", "৪", "4", "৫", "5", "৬", "6", "৭", "7", "৮", "8", "৯", "9",
)

// words cuts a text into folded words. A single letter carries no meaning, a single digit does.
func words(text string) []string {
	parts := strings.FieldsFunc(folder.Replace(strings.ToLower(text)), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsMark(r) && !unicode.IsDigit(r)
	})
	return slices.DeleteFunc(parts, func(w string) bool { return len([]rune(w)) < 2 && !unicode.IsDigit([]rune(w)[0]) })
}

// finder is the index of all questions.
type finder struct {
	version string
	built   time.Time
	places  map[string]map[int]float64 // word -> number of the question in ids -> weight
	runes   map[string][]rune          // the same words, ready for comparing letters
	ids     []int64
}

// old tells whether the index has to be built again. The pause matters when Redis is down: then
// every request sees another version, and a build for each search would be a waste.
func (f *finder) old(version string, now time.Time) bool {
	return f == nil || (f.version != version && now.Sub(f.built) >= pause)
}

// newFinder reads every question once.
func newFinder(questions []contracts.Question) *finder {
	f := &finder{places: map[string]map[int]float64{}, runes: map[string][]rune{}, ids: make([]int64, len(questions))}
	for i, q := range questions {
		f.ids[i] = q.ID
		for _, part := range []struct {
			text   string
			weight float64
		}{
			{q.Body, inQuestion},
			{q.Topic + " " + q.TopicBn + " " + q.SubjectName + " " + q.SubjectNameBn, inTopic},
			{q.OptionA + " " + q.OptionB + " " + q.OptionC + " " + q.OptionD, inOption},
			{q.Explanation, inExplanation},
		} {
			for _, w := range words(part.text) {
				if f.places[w] == nil {
					f.places[w], f.runes[w] = map[int]float64{}, []rune(w)
				}
				f.places[w][i] = max(f.places[w][i], part.weight) // the best place counts, not the number of times
			}
		}
	}
	return f
}

// find returns the questions for a search, the best first. A question must have every word of the
// search. When none has, those with the most words are shown.
func (f *finder) find(query string) []int64 {
	type hit struct {
		words int
		score float64
	}
	hits := map[int]hit{}
	wanted := words(query)
	for _, w := range wanted[:min(len(wanted), maxWords)] {
		for i, score := range f.like([]rune(w)) {
			hits[i] = hit{hits[i].words + 1, hits[i].score + score}
		}
	}
	most := 0
	for _, h := range hits {
		most = max(most, h.words)
	}
	var found []int
	for i, h := range hits {
		if h.words == most {
			found = append(found, i)
		}
	}
	slices.SortFunc(found, func(a, b int) int {
		return cmp.Or(cmp.Compare(hits[b].score, hits[a].score), cmp.Compare(f.ids[a], f.ids[b]))
	})
	var out []int64
	for _, i := range found {
		out = append(out, f.ids[i])
	}
	return out
}

// like gives every question that has this word a score. The same word counts fully and a longer
// one with the same beginning a little less, because Bangla puts endings on words. Only when both
// fail, words with a few other letters are tried.
func (f *finder) like(w []rune) map[int]float64 {
	if len(w) > maxLetters {
		return nil
	}
	out := map[int]float64{}
	add := func(word string, share float64) {
		for i, weight := range f.places[word] {
			out[i] = max(out[i], weight*share)
		}
	}
	for word, letters := range f.runes {
		switch {
		case slices.Equal(letters, w):
			add(word, 1)
		case len(w) > 1 && len(letters) > len(w) && slices.Equal(letters[:len(w)], w):
			add(word, 0.8)
		}
	}
	allowed := len(w) / 4 // 4 to 7 letters may have one mistake, 8 or more two
	if len(out) > 0 || allowed == 0 {
		return out
	}
	allowed = min(allowed, 2)
	for word, letters := range f.runes {
		if letters[0] == w[0] && len(letters) >= len(w)-allowed {
			if d := distance(w, letters); d <= allowed {
				add(word, 0.6/float64(d))
			}
		}
	}
	return out
}

// distance counts the letters to change, add, remove or swap until w is the beginning of word.
func distance(w, word []rune) int {
	word = word[:min(len(word), len(w)+2)] // a longer rest is an ending and costs nothing
	before, last, now := make([]int, len(word)+1), make([]int, len(word)+1), make([]int, len(word)+1)
	for j := range last {
		last[j] = j
	}
	for i := 1; i <= len(w); i++ {
		now[0] = i
		for j := 1; j <= len(word); j++ {
			cost := 1
			if w[i-1] == word[j-1] {
				cost = 0
			}
			now[j] = min(last[j]+1, now[j-1]+1, last[j-1]+cost)
			if i > 1 && j > 1 && w[i-1] == word[j-2] && w[i-2] == word[j-1] { // two letters changed places
				now[j] = min(now[j], before[j-2]+1)
			}
		}
		before, last, now = last, now, before
	}
	return slices.Min(last)
}

// searcher keeps the index of this copy of the API.
type searcher struct {
	mu    sync.Mutex // one build at a time; a finished index never changes
	index *finder
}

// forget throws the index away, so an editor finds an edited question at once.
func (s *searcher) forget() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.index = nil
}

// Search returns the IDs of all questions that fit, the best first.
func (s *Service) Search(ctx context.Context, query string) ([]int64, error) {
	index, err := s.finder(ctx)
	if err != nil {
		return nil, err
	}
	return index.find(query), nil
}

// finder returns the index and builds it when it is missing or old. The version in the shared
// cache disappears with every edit, so the other copies of the API build a new index soon, too.
func (s *Service) finder(ctx context.Context) (*finder, error) {
	version, err := cache.Remember(ctx, s.cache, searchKey, 10*time.Minute, func(context.Context) (string, error) { return uuid.NewString(), nil })
	if err != nil {
		return nil, err
	}
	s.search.mu.Lock()
	defer s.search.mu.Unlock()
	if s.search.index.old(version, time.Now()) {
		refs, err := s.Index(ctx)
		if err != nil {
			return nil, err
		}
		ids := make([]int64, len(refs))
		for i, r := range refs {
			ids[i] = r.ID
		}
		full, err := s.LoadAll(ctx, ids)
		if err != nil {
			return nil, err
		}
		questions := make([]contracts.Question, 0, len(ids))
		for _, id := range ids { // a map has no order
			questions = append(questions, full[id])
		}
		s.search.index = newFinder(questions)
		s.search.index.version, s.search.index.built = version, time.Now()
	}
	return s.search.index, nil
}
