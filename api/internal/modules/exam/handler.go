package exam

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Public registers routes that need no login.
func (h *Handler) Public(r chi.Router) {
	r.Get("/exam-rules", httpx.Handle(h.configs)) // the plans page shows the limits that really apply
	r.Get("/demo/questions", httpx.Handle(h.demoQuestions))
	r.Post("/demo/check", httpx.Handle(h.demoCheck))
}

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/exams", httpx.Handle(h.modes))
	r.Get("/question-bank", httpx.Handle(h.pastBank))
	r.Post("/attempts", httpx.Handle(h.start))
	r.Get("/attempts/{id}", httpx.Handle(h.view))
	r.Patch("/attempts/{id}/answers", httpx.Handle(h.save))
	r.Post("/attempts/{id}/submit", httpx.Handle(h.submit))
}

// Admin registers rule routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/exam-configs", httpx.Handle(h.configs))
	r.Put("/exam-configs/{mode}", httpx.Handle(h.saveConfig))
}

// changesBody is the body of both save and submit.
type changesBody struct {
	Changes []Change `json:"changes"`
}

// modes answers GET /exams: every kind of exam and what this learner may still do today.
func (h *Handler) modes(w http.ResponseWriter, r *http.Request) error {
	modes, err := h.svc.Modes(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, modes)
}

// pastBank answers GET /question-bank: past questions by exam and by topic, with the learner's progress.
func (h *Handler) pastBank(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.PastBank(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// start answers POST /attempts: 201 for a new exam, 200 when one is running already.
func (h *Handler) start(w http.ResponseWriter, r *http.Request) error {
	var in StartInput
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	id, created, err := h.svc.Start(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	status := http.StatusOK // the running exam is continued
	if created {
		status = http.StatusCreated
	}
	return httpx.JSON(w, status, map[string]any{"id": id, "resumed": !created})
}

// attemptID reads the ID in the address. A wrong format is simply "not found".
func attemptID(r *http.Request) (uuid.UUID, error) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return id, errNotFound
	}
	return id, nil
}

// view answers GET /attempts/{id}: questions, saved answers and the time left.
func (h *Handler) view(w http.ResponseWriter, r *http.Request) error {
	id, err := attemptID(r)
	if err != nil {
		return err
	}
	view, err := h.svc.View(r.Context(), session.From(r.Context()).UserID, id)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, view)
}

// save answers PATCH /attempts/{id}/answers and returns the time left.
func (h *Handler) save(w http.ResponseWriter, r *http.Request) error {
	id, err := attemptID(r)
	if err != nil {
		return err
	}
	var in changesBody
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	left, err := h.svc.Save(r.Context(), session.From(r.Context()).UserID, id, in.Changes)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]int64{"remaining_ms": left})
}

// submit answers POST /attempts/{id}/submit. A second request does no harm.
func (h *Handler) submit(w http.ResponseWriter, r *http.Request) error {
	id, err := attemptID(r)
	if err != nil {
		return err
	}
	var in changesBody
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	if err := h.svc.Submit(r.Context(), session.From(r.Context()).UserID, id, in.Changes); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]any{"id": id})
}

// configs answers GET /admin/exam-configs.
func (h *Handler) configs(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.Configs(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// saveConfig answers PUT /admin/exam-configs/{mode}.
func (h *Handler) saveConfig(w http.ResponseWriter, r *http.Request) error {
	var in Config
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	in.Mode = chi.URLParam(r, "mode")
	cfg, err := h.svc.SaveConfig(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, cfg)
}
