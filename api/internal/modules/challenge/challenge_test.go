package challenge

import (
	"regexp"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestRank(t *testing.T) {
	me := uuid.New()
	at := func(minute int) time.Time { return time.Date(2026, 12, 29, 10, minute, 0, 0, time.UTC) }
	players := []player{ // in the order in which they joined
		{UserID: uuid.New(), Name: "Slow Winner", Joined: at(1), Finished: true, Points: 9, Seconds: 300},
		{UserID: me, Name: "Me", Joined: at(2), Finished: true, Points: 9, Seconds: 120},
		{UserID: uuid.New(), Name: "Still Playing", Joined: at(3)},
		{UserID: uuid.New(), Name: "Below Zero", Joined: at(4), Finished: true, Points: -2, Seconds: 60},
		{UserID: uuid.New(), Name: "Also Slow", Joined: at(5), Finished: true, Points: 9, Seconds: 300},
	}
	var names string
	var places []int
	for _, r := range rank(players, me, true) {
		names += r.Name + ","
		places = append(places, r.Rank)
	}
	// more points first, then less time; the same points and time share a place
	if names != "Me,Slow W.,Also S.,Below Z.,Still P.," || places[0] != 1 || places[1] != 2 || places[2] != 2 || places[3] != 4 || places[4] != 0 {
		t.Errorf("%s %v", names, places)
	}
	for i, r := range rank(players, me, false) {
		if r.Points != nil || r.Correct != nil || r.Seconds != nil || r.Rank != 0 || r.Name[:1] != players[i].Name[:1] {
			t.Errorf("row %d tells too much before the own exam: %+v", i, r)
		}
	}
}

func TestCodes(t *testing.T) {
	seen := map[string]bool{}
	for range 1000 {
		code := newCode()
		if !regexp.MustCompile(`^[A-HJ-NP-Z2-9]{8}$`).MatchString(code) || seen[code] {
			t.Fatalf("code %q", code)
		}
		seen[code] = true
	}
}
