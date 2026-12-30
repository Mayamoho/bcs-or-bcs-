package insight

import (
	"net/http"
	"strconv"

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
	r.Put("/study/{id}/read", httpx.Handle(h.read))
	r.Get("/analytics/overview", httpx.Handle(h.overview))
	r.Get("/streak", httpx.Handle(h.streak))
	r.Get("/leaderboard", httpx.Handle(h.board))
}

// Admin registers routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/attempts", httpx.Handle(h.adminAttempts))
	r.Get("/attempts/{id}", httpx.Handle(h.adminResult))
}

// history answers GET /attempts?mode=quick_run&passed=true with the finished exams of the learner.
func (h *Handler) history(w http.ResponseWriter, r *http.Request) error {
	filter := Filter{Mode: r.URL.Query().Get("mode")}
	if passed, err := strconv.ParseBool(r.URL.Query().Get("passed")); err == nil {
		filter.Passed = &passed
	}
	list, err := h.svc.History(r.Context(), session.From(r.Context()).UserID, filter, httpx.ReadPage(r))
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

// read records an untimed question once per learner per day.
func (h *Handler) read(w http.ResponseWriter, r *http.Request) error {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id < 1 {
		return apperr.NotFound("This question")
	}
	if err = h.svc.Read(r.Context(), session.From(r.Context()).UserID, id); err != nil {
		return err
	}
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusNoContent)
	return nil
}

// overview answers GET /analytics/overview, the numbers of the progress page.
func (h *Handler) overview(w http.ResponseWriter, r *http.Request) error {
	o, err := h.svc.Overview(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, o)
}

// streak answers GET /streak: days in a row, the current week and the badges.
func (h *Handler) streak(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Streak(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// board answers GET /leaderboard?period=week&target_bcs=52.
func (h *Handler) board(w http.ResponseWriter, r *http.Request) error {
	period := r.URL.Query().Get("period")
	if period == "" {
		period = "week"
	}
	out, err := h.svc.Board(r.Context(), session.From(r.Context()).UserID, period, httpx.QueryInt(r, "target_bcs", 0))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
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
