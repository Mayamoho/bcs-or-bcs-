package insight

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/attempts", httpx.Handle(h.history))
	r.Get("/attempts/{id}/result", httpx.Handle(h.result))
	r.Get("/analytics/overview", httpx.Handle(h.overview))
}

// Admin registers routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/attempts", httpx.Handle(h.adminAttempts))
	r.Get("/attempts/{id}", httpx.Handle(h.adminResult))
}

// history answers GET /attempts with the finished exams of the learner.
func (h *Handler) history(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.History(r.Context(), session.From(r.Context()).UserID, httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// result answers GET /attempts/{id}/result.
func (h *Handler) result(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This result")
	}
	res, err := h.svc.Result(r.Context(), session.From(r.Context()).UserID, id)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, res)
}

// overview answers GET /analytics/overview, the numbers of the progress page.
func (h *Handler) overview(w http.ResponseWriter, r *http.Request) error {
	o, err := h.svc.Overview(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, o)
}

// adminAttempts answers GET /admin/attempts with the exams of all learners.
func (h *Handler) adminAttempts(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.AdminAttempts(r.Context(), r.URL.Query().Get("q"), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// adminResult answers GET /admin/attempts/{id}.
func (h *Handler) adminResult(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This result")
	}
	res, err := h.svc.AdminResult(r.Context(), id)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, res)
}
