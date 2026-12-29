package insight

import (
	"testing"
	"time"

	"github.com/google/uuid"
)

// day is a short way to write a date.
func day(text string) time.Time {
	d, err := time.Parse(time.DateOnly, text)
	if err != nil {
		panic(err)
	}
	return d
}

func TestWeekStartsOnSaturday(t *testing.T) {
	for in, want := range map[string]string{
		"2026-12-26": "2026-12-26", // a Saturday stays
		"2026-12-28": "2026-12-26",
		"2027-01-01": "2026-12-26", // a Friday is the last day, also over the new year
		"2027-01-02": "2027-01-02",
	} {
		if got := weekStart(day(in)).Format(time.DateOnly); got != want {
			t.Errorf("week of %s starts on %s, want %s", in, got, want)
		}
	}
}

func TestSpan(t *testing.T) {
	now := time.Date(2027, 1, 1, 23, 30, 0, 0, dhaka)
	for period, want := range map[string][2]string{
		"week":  {"2026-12-26", "2027-01-02"},
		"last":  {"2026-12-19", "2026-12-26"},
		"month": {"2027-01-01", "2027-02-01"},
	} {
		from, until, err := span(period, now)
		if got := [2]string{from.Format(time.DateOnly), until.Format(time.DateOnly)}; err != nil || got != want {
			t.Errorf("%s = %v, want %v (%v)", period, got, want, err)
		}
	}
	if _, _, err := span("year", now); err == nil {
		t.Error("an unknown period must be refused")
	}
}

func TestRankSharesPlaces(t *testing.T) {
	me := uuid.New()
	list := []player{{Points: 30, Target: 52}, {Points: 20, Target: 50}, {ID: me, Points: 20, Target: 52}, {Points: 5, Target: 52}}
	b := rank(list, me, 0)
	var places []int
	for _, r := range b.Rows {
		places = append(places, r.Rank)
	}
	if len(places) != 4 || places[0] != 1 || places[1] != 2 || places[2] != 2 || places[3] != 4 {
		t.Errorf("places = %v, want 1 2 2 4", places)
	}
	if b.Me == nil || b.Gap != 10 {
		t.Errorf("me = %v, gap = %v, want 10 points to the first place", b.Me, b.Gap)
	}
	if b = rank(list, me, 52); b.Learners != 3 || b.Me.Rank != 2 {
		t.Errorf("among the 52nd BCS: %+v", b)
	}
	if b = rank(list, uuid.New(), 0); b.Me != nil || b.Gap != 0 {
		t.Errorf("a stranger has a row: %+v", b.Me)
	}
}

func TestRankAlwaysFindsMe(t *testing.T) {
	me := uuid.New()
	var list []player
	for i := range 80 {
		list = append(list, player{ID: uuid.New(), Points: float64(100 - i)})
	}
	list[70].ID = me
	if b := rank(list, me, 0); len(b.Rows) != boardSize || b.Learners != 80 || b.Me == nil || b.Me.Rank != 71 || b.Gap != 1 {
		t.Errorf("rows %d, me %+v", len(b.Rows), b.Me)
	}
}

func TestShortName(t *testing.T) {
	for in, want := range map[string]string{
		"Rahim Uddin": "Rahim U.", "Md. Abdul Karim": "Abdul K.", "Md. Karim": "Md. K.", "Ayesha": "Ayesha", " ": "?", "নুসরাত জাহান": "নুসরাত জা.", "রফিকুল ইসলাম": "রফিকুল ই.",
	} {
		if got := shortName(in); got != want {
			t.Errorf("shortName(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestViewStreak(t *testing.T) {
	today := day("2026-12-28") // a Monday
	v := viewStreak([]time.Time{today, day("2026-12-27"), day("2026-12-26"), day("2026-12-20"), day("2026-12-19"), day("2026-12-18"), day("2026-12-17")}, today)
	if v.Current != 3 || v.Longest != 4 || v.Total != 7 || !v.Today || v.Next != 7 || len(v.Badges) != 1 {
		t.Errorf("view = %+v", v)
	}
	if len(v.Week) != 7 || v.Week[0].Date != "2026-12-26" || !v.Week[2].Done || v.Week[3].Done {
		t.Errorf("week = %+v", v.Week)
	}
	if v = viewStreak(nil, today); v.Current != 0 || v.Longest != 0 || v.Next != 3 || v.Today {
		t.Errorf("a new learner = %+v", v)
	}
}
