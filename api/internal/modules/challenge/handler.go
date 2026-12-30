package challenge

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Public registers routes that need no login.
func (h *Handler) Public(r chi.Router) {
	r.Get("/challenges/{code}/invite", httpx.Handle(h.invite)) // a friend may not have an account yet
}

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/challenges", httpx.Handle(h.list))
	r.Post("/challenges", httpx.Handle(h.create))
	r.Get("/challenges/{code}", httpx.Handle(h.board))
	r.Post("/challenges/{code}/start", httpx.Handle(h.start))
}

// invite answers GET /challenges/{code}/invite with the public part.
func (h *Handler) invite(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Invite(r.Context(), chi.URLParam(r, "code"))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// list answers GET /challenges with the newest challenges of the learner.
func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.List(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// create answers POST /challenges with the code of the new challenge.
func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		SubjectID int   `json:"subject_id"`
		Count     int   `json:"count"`
		Topics    []int `json:"topic_ids"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	code, err := h.svc.Create(r.Context(), session.From(r.Context()).UserID, in.SubjectID, in.Count, in.Topics)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusCreated, map[string]string{"code": code})
}

// board answers GET /challenges/{code} with the players.
func (h *Handler) board(w http.ResponseWriter, r *http.Request) error {
	out, err := h.svc.Board(r.Context(), session.From(r.Context()).UserID, chi.URLParam(r, "code"))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, out)
}

// start answers POST /challenges/{code}/start: 201 for a new exam, 200 for the one the learner has.
func (h *Handler) start(w http.ResponseWriter, r *http.Request) error {
	id, created, err := h.svc.Start(r.Context(), session.From(r.Context()).UserID, chi.URLParam(r, "code"))
	if err != nil {
		return err
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	return httpx.JSON(w, status, map[string]any{"id": id})
}
