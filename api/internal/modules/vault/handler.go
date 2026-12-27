package vault

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP. Retrying uses the normal exam routes.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/vault", httpx.Handle(h.list))
	r.Get("/vault/shelves", httpx.Handle(h.shelves))
	r.Delete("/vault/saved/{id}", httpx.Handle(h.unsave))
}

// list answers GET /vault with questions. Subject, topic and set are optional filters.
func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	q := r.URL.Query()
	scope := contracts.VaultScope{SubjectID: httpx.QueryInt(r, "subject_id", 0), TopicID: httpx.QueryInt(r, "topic_id", 0), Set: q.Get("set")}
	page, err := h.svc.List(r.Context(), session.From(r.Context()).UserID, q.Get("status"), scope, httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, page)
}

// shelves answers GET /vault/shelves with the numbers per subject and topic.
func (h *Handler) shelves(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Shelves(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// unsave answers DELETE /vault/saved/{id} and removes the mark of a question.
func (h *Handler) unsave(w http.ResponseWriter, r *http.Request) error {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		return apperr.NotFound("This question")
	}
	if err := h.svc.Unsave(r.Context(), session.From(r.Context()).UserID, id); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}
