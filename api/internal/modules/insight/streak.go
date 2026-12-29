package insight

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// milestones are the streaks that earn a badge.
var milestones = []int{3, 7, 14, 30, 60, 100, 200, 365}

// WeekDay is one circle in the row of the current week.
type WeekDay struct {
	Date string `json:"date"` // 2026-12-28
	Done bool   `json:"done"`
}

// StreakView is everything about studying day after day.
type StreakView struct {
	Current int       `json:"current"` // days in a row, up to today or yesterday
	Longest int       `json:"longest"`
	Total   int       `json:"total"` // all days with some work
	Today   bool      `json:"today"` // is today done already?
	Week    []WeekDay `json:"week"`  // Saturday to Friday
	Next    int       `json:"next"`  // the next badge; 0 = all are earned
	Badges  []int     `json:"badges"`
}

// Streak returns the streak of a learner.
func (s *Service) Streak(ctx context.Context, userID uuid.UUID) (StreakView, error) {
	if err := s.closeExpired(ctx, userID); err != nil {
		return StreakView{}, err
	}
	days, today, err := activeDays(ctx, s.db, userID)
	if err != nil {
		return StreakView{}, err
	}
	return viewStreak(days, today), nil
}

// viewStreak turns the list of active days, newest first, into the view.
func viewStreak(days []time.Time, today time.Time) StreakView {
	out := StreakView{Current: Streak(days, today), Longest: longest(days), Total: len(days), Badges: []int{}}
	done := map[time.Time]bool{}
	for _, d := range days {
		done[d] = true
	}
	out.Today = done[today]
	saturday := weekStart(today)
	for i := range 7 {
		day := saturday.AddDate(0, 0, i)
		out.Week = append(out.Week, WeekDay{Date: day.Format(time.DateOnly), Done: done[day]})
	}
	for _, m := range milestones {
		if m <= out.Longest {
			out.Badges = append(out.Badges, m)
		}
		if out.Next == 0 && m > out.Current {
			out.Next = m
		}
	}
	return out
}

// longest finds the longest row of days without a gap. days is newest first.
func longest(days []time.Time) int {
	best, run := 0, 0
	for i, d := range days {
		if i > 0 && d.Equal(days[i-1].AddDate(0, 0, -1)) {
			run++
		} else {
			run = 1
		}
		best = max(best, run)
	}
	return best
}

// weekStart returns the Saturday on or before a day, because our week starts on Saturday.
func weekStart(day time.Time) time.Time {
	return day.AddDate(0, 0, -(int(day.Weekday())+1)%7)
}
