package quick

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Public registers routes that need no login.
func (h *Handler) Public(r chi.Router) {
	r.Get("/quick-rules", httpx.Handle(h.rules))
}

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/cards", httpx.Handle(h.deck))
	r.Get("/cards/summary", httpx.Handle(h.summary))
	r.Post("/cards/{id}", httpx.Handle(h.review))
	r.Post("/quick/rounds", httpx.Handle(h.round))
	r.Get("/study", httpx.Handle(h.study))
}

// rules answers GET /quick-rules with the daily limits of the Free plan.
func (h *Handler) rules(w http.ResponseWriter, r *http.Request) error {
	return httpx.JSON(w, http.StatusOK, h.svc.Limits(r.Context()))
}

// scope reads the optional filters of a deck.
func scope(r *http.Request) Scope {
	return Scope{SubjectID: httpx.QueryInt(r, "subject_id", 0), TopicID: httpx.QueryInt(r, "topic_id", 0), BCS: httpx.QueryInt(r, "bcs_no", 0), From: r.URL.Query().Get("from")}
}

// deck answers GET /cards with the next flashcards.
func (h *Handler) deck(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Deck(r.Context(), session.From(r.Context()).UserID, scope(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// study answers GET /study: past BCS questions with answers, by exam, subject or topic. With ?q= it
// searches the whole bank.
func (h *Handler) study(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Study(r.Context(), session.From(r.Context()).UserID, r.URL.Query().Get("q"), scope(r), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// summary answers GET /cards/summary with the number of cards in each box.
func (h *Handler) summary(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Summary(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// review answers POST /cards/{id}: the learner knew the answer or not.
func (h *Handler) review(w http.ResponseWriter, r *http.Request) error {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		return apperr.NotFound("This question")
	}
	var in struct {
		Known bool `json:"known"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	out, err := h.svc.Review(r.Context(), session.From(r.Context()).UserID, id, in.Known)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// round answers POST /quick/rounds: questions for one quick game.
func (h *Handler) round(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Round(r.Context(), session.From(r.Context()).UserID, scope(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}
