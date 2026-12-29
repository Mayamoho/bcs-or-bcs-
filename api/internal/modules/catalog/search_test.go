package catalog

import (
	"slices"
	"testing"
	"time"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
)

// Two spellings that sound the same must become the same word.
func TestFoldForgivesSpelling(t *testing.T) {
	for _, pair := range [][2]string{
		{"রবীন্দ্রনাথ", "রবিন্দ্রনাথ"}, // long and short vowel
		{"ব্যাকরণ", "ব্যাকরন"},         // ণ and ন
		{"শহীদ", "সহিদ"},               // শ and স
		{"বাড়ি", "বারি"},              // ড় and র
		{"জাদুঘর", "যাদুঘর"},           // জ and য
		{"১৯৭১", "1971"},               // Bangla and English digits
		{"হয়", "হয়"},                 // one letter and letter with dot
		{"Shakespeare", "SHAKESPEARE"},
	} {
		if a, b := words(pair[0]), words(pair[1]); len(a) != 1 || !slices.Equal(a, b) {
			t.Errorf("%q becomes %q, %q becomes %q", pair[0], a, pair[1], b)
		}
	}
	if got := words("Who wrote ‘Hamlet’? (1603) – a play"); !slices.Equal(got, []string{"who", "wrote", "hamlet", "1603", "play"}) {
		t.Errorf("words = %q", got)
	}
}

func TestFinder(t *testing.T) {
	q := func(id int64, topic, body, right, explanation string) contracts.Question {
		return contracts.Question{ID: id, SubjectName: "Subject", SubjectNameBn: "বিষয়", Topic: topic, Body: body, OptionA: right, OptionB: "Another", Correct: "A", Explanation: explanation}
	}
	f := newFinder([]contracts.Question{
		q(1, "Literature", "Who wrote ‘Hamlet’?", "William Shakespeare", "A tragedy."),
		q(2, "Literature", "‘গীতাঞ্জলি’ কার লেখা?", "রবীন্দ্রনাথ ঠাকুর", "১৯১৩ সালে নোবেল।"),
		q(3, "Constitution", "রাষ্ট্রপতির মেয়াদ কত বছর?", "৫", "সংবিধানের ৫০ অনুচ্ছেদ।"),
		q(4, "Constitution", "সংবিধানের রক্ষক কে?", "সুপ্রিম কোর্ট", "আদালত ব্যাখ্যা দেন।"),
		q(5, "Grammar", "Which word is a noun?", "Honesty", "Shakespeare used it often."),
	})
	for _, c := range []struct {
		name, query string
		want        []int64
	}{
		{"the question counts more than the explanation", "সংবিধান", []int64{4, 3}},
		{"an option counts more than the explanation", "Shakespeare", []int64{1, 5}},
		{"a wrong letter", "Shakespere", []int64{1, 5}},
		{"two letters changed places", "Hamlte", []int64{1}},
		{"a Bangla spelling mistake", "রবিন্দ্রনাত", []int64{2}},
		{"the beginning of a word is enough", "shakes", []int64{1, 5}},
		{"the name of a topic", "constitution", []int64{3, 4}},
		{"all words together", "shakespeare noun", []int64{5}},
		{"nobody has all words, so one is enough", "hamlet xyzxyz", []int64{1}},
		{"nothing like it", "qqqqqqq", nil},
		{"only signs", "?! –", nil},
		{"digits in both scripts", "1913", []int64{2}},
	} {
		if got := f.find(c.query); !slices.Equal(got, c.want) {
			t.Errorf("%s: find(%q) = %v, want %v", c.name, c.query, got, c.want)
		}
	}
}

// While Redis is down, every request sees another version. That must not build an index each time.
func TestIndexIsNotBuiltTooOften(t *testing.T) {
	now := time.Now()
	f := &finder{version: "a", built: now}
	for _, c := range []struct {
		name    string
		index   *finder
		version string
		after   time.Duration
		want    bool
	}{
		{"no index yet", nil, "a", 0, true},
		{"nothing changed", f, "a", time.Hour, false},
		{"another copy edited a question", f, "b", 6 * time.Second, true},
		{"a new version with every request", f, "b", time.Second, false},
	} {
		if got := c.index.old(c.version, now.Add(c.after)); got != c.want {
			t.Errorf("%s: old = %v, want %v", c.name, got, c.want)
		}
	}
}
