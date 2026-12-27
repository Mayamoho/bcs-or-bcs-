package admin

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

// Admin registers routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/dashboard", httpx.Handle(h.dashboard))
	r.Get("/settings", httpx.Handle(h.settings))
	r.Put("/settings/{key}", httpx.Handle(h.setSetting))
	r.Get("/audit", httpx.Handle(h.audit))
}

// dashboard answers GET /admin/dashboard with all numbers of the first admin page.
func (h *Handler) dashboard(w http.ResponseWriter, r *http.Request) error {
	d, err := h.svc.Dashboard(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, d)
}

// settings answers GET /admin/settings.
func (h *Handler) settings(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.Settings(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// setSetting answers PUT /admin/settings/{key} and changes one number.
func (h *Handler) setSetting(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Value int `json:"value"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	if err := h.svc.SetSetting(r.Context(), session.From(r.Context()).UserID, chi.URLParam(r, "key"), in.Value); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// audit answers GET /admin/audit, the change log.
func (h *Handler) audit(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.AuditLog(r.Context(), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}
