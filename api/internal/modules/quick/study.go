package quick

import (
	"cmp"
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// maxSaved is far above what anybody saves by hand.
const maxSaved = 100_000

// Study returns one page of questions with their answers, for reading: all past BCS questions of a
// scope, or everything that fits a search. It has no daily limit on any plan. Questions of an exam
// that is running right now are left out (see usable).
func (s *Service) Study(ctx context.Context, userID uuid.UUID, search string, scope Scope, p httpx.Page) (httpx.List[Card], error) {
	none := httpx.List[Card]{}
	search = strings.TrimSpace(search)
	if scope.From = FromPast; search != "" {
		scope.From = FromAll
	}
	usable, err := s.usable(ctx, userID, scope)
	if err != nil {
		return none, err
	}
	var ids []int64
	if search != "" {
		ids, err = s.bank.Search(ctx, search)
		ids = slices.DeleteFunc(ids, func(id int64) bool { _, ok := usable[id]; return !ok })
	} else {
		ids, err = s.inOrder(ctx, usable)
	}
	if err != nil {
		return none, err
	}
	from := min(p.Offset(), len(ids))
	cards, err := s.load(ctx, ids[from:min(from+p.Size, len(ids))], nil)
	if err != nil {
		return none, err
	}
	saved, err := s.vault.DueQuestions(ctx, userID, contracts.VaultScope{Set: contracts.SetSaved}, maxSaved)
	for i, c := range cards {
		cards[i].Saved = slices.Contains(saved, c.QuestionID)
	}
	return httpx.NewList(cards, len(ids), p), err
}

// inOrder sorts past questions: the newest exam first, then by the subjects of the syllabus. The
// order never changes, so a reader can go on tomorrow at the same page.
func (s *Service) inOrder(ctx context.Context, usable map[int64]contracts.QuestionRef) ([]int64, error) {
	subjects, err := s.bank.Subjects(ctx)
	if err != nil {
		return nil, err
	}
	place := map[int]int{} // subject ID -> its place in the syllabus
	for i, subject := range subjects {
		place[subject.ID] = i
	}
	ids := make([]int64, 0, len(usable))
	for id := range usable {
		ids = append(ids, id)
	}
	slices.SortFunc(ids, func(x, y int64) int {
		a, b := usable[x], usable[y]
		return cmp.Or(cmp.Compare(b.BCS, a.BCS), cmp.Compare(place[a.SubjectID], place[b.SubjectID]), cmp.Compare(a.ID, b.ID))
	})
	return ids, nil
}
