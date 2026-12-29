package quick

import (
	"cmp"
	"context"
	"slices"

	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
)

// Study returns one page of past BCS questions with their answers, for reading. It has no daily
// limit on any plan. Questions of an exam that is running right now are left out (see usable).
func (s *Service) Study(ctx context.Context, userID uuid.UUID, scope Scope, p httpx.Page) (httpx.List[Card], error) {
	scope.From = FromPast
	usable, err := s.usable(ctx, userID, scope)
	if err != nil {
		return httpx.List[Card]{}, err
	}
	subjects, err := s.bank.Subjects(ctx)
	if err != nil {
		return httpx.List[Card]{}, err
	}
	place := map[int]int{} // subject ID -> its place in the syllabus
	for i, subject := range subjects {
		place[subject.ID] = i
	}
	refs := make([]contracts.QuestionRef, 0, len(usable))
	for _, q := range usable {
		refs = append(refs, q)
	}
	// The order never changes, so a reader can go on tomorrow at the same page.
	slices.SortFunc(refs, func(a, b contracts.QuestionRef) int {
		return cmp.Or(cmp.Compare(b.BCS, a.BCS), cmp.Compare(place[a.SubjectID], place[b.SubjectID]), cmp.Compare(a.ID, b.ID))
	})
	from := min(p.Offset(), len(refs))
	page := refs[from:min(from+p.Size, len(refs))]
	ids := make([]int64, len(page))
	for i, q := range page {
		ids[i] = q.ID
	}
	cards, err := s.load(ctx, ids, nil)
	return httpx.NewList(cards, len(refs), p), err
}
