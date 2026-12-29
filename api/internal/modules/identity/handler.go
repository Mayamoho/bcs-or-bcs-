package identity

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// Handler exposes the service over HTTP.
type Handler struct {
	svc    *Service
	secure bool          // Secure cookies need HTTPS, which local development lacks
	ttl    time.Duration // life of the refresh cookie
	access time.Duration // life of the access cookie
}

// NewHandler creates the handler.
func NewHandler(svc *Service, secure bool, accessTTL, refreshTTL time.Duration) *Handler {
	return &Handler{svc: svc, secure: secure, ttl: refreshTTL, access: accessTTL}
}

// Public registers routes that work without a login.
func (h *Handler) Public(r chi.Router) {
	r.Post("/auth/register", httpx.Handle(h.register))
	r.Post("/auth/login", httpx.Handle(h.login))
	r.Post("/auth/refresh", httpx.Handle(h.refresh))
	r.Post("/auth/logout", httpx.Handle(h.logout))
}

// Private registers routes for logged-in users.
func (h *Handler) Private(r chi.Router) {
	r.Get("/me", httpx.Handle(h.me))
	r.Patch("/me", httpx.Handle(h.update))
	r.Put("/me/goal", httpx.Handle(h.goal))
	r.Put("/me/board", httpx.Handle(h.board))
	r.Post("/me/password", httpx.Handle(h.password))
}

// Admin registers routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/users", httpx.Handle(h.list))
	r.Patch("/users/{id}", httpx.Handle(h.setAccess))
}

// register answers POST /auth/register and logs the new learner in.
func (h *Handler) register(w http.ResponseWriter, r *http.Request) error {
	var in RegisterInput
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, tokens, err := h.svc.Register(r.Context(), in)
	if err != nil {
		return err
	}
	h.setCookies(w, tokens)
	return httpx.JSON(w, http.StatusCreated, user)
}

// login answers POST /auth/login and sets the session cookies.
func (h *Handler) login(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, tokens, err := h.svc.Login(r.Context(), in.Email, in.Password)
	if err != nil {
		return err
	}
	h.setCookies(w, tokens)
	return httpx.JSON(w, http.StatusOK, user)
}

// refresh answers POST /auth/refresh and exchanges the long-lived cookie for new ones.
func (h *Handler) refresh(w http.ResponseWriter, r *http.Request) error {
	cookie, err := r.Cookie(session.RefreshCookie)
	if err != nil {
		return apperr.Unauthorized("Please log in.")
	}
	tokens, err := h.svc.Refresh(r.Context(), cookie.Value)
	if err != nil {
		h.clearCookies(w) // the browser should forget a session that no longer works
		return err
	}
	h.setCookies(w, tokens)
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// logout answers POST /auth/logout. It works without a valid session too.
func (h *Handler) logout(w http.ResponseWriter, r *http.Request) error {
	if cookie, err := r.Cookie(session.RefreshCookie); err == nil {
		if err := h.svc.Logout(r.Context(), cookie.Value); err != nil {
			return err
		}
	}
	h.clearCookies(w)
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// me answers GET /me with the logged-in user.
func (h *Handler) me(w http.ResponseWriter, r *http.Request) error {
	user, err := h.svc.Me(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, user)
}

// update answers PATCH /me: name and target BCS.
func (h *Handler) update(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Name      string `json:"name"`
		TargetBCS int    `json:"target_bcs"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, err := h.svc.UpdateProfile(r.Context(), session.From(r.Context()).UserID, in.Name, in.TargetBCS)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, user)
}

// board answers PUT /me/board: show me on the leaderboard or not.
func (h *Handler) board(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Show bool `json:"show"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, err := h.svc.ShowOnBoard(r.Context(), session.From(r.Context()).UserID, in.Show)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, user)
}

// goal answers PUT /me/goal: target score, minutes for each day and the exam date.
func (h *Handler) goal(w http.ResponseWriter, r *http.Request) error {
	var in GoalInput
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, err := h.svc.SetGoal(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, user)
}

// password answers POST /me/password and sets new cookies for this device.
func (h *Handler) password(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Current string `json:"current_password"`
		New     string `json:"new_password"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	tokens, err := h.svc.ChangePassword(r.Context(), session.From(r.Context()).UserID, in.Current, in.New)
	if err != nil {
		return err
	}
	h.setCookies(w, tokens)
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// list answers GET /admin/users.
func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	page, err := h.svc.ListUsers(r.Context(), r.URL.Query().Get("q"), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, page)
}

// setAccess answers PATCH /admin/users/{id}: role and status.
func (h *Handler) setAccess(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This user")
	}
	var in struct {
		Role   string `json:"role"`
		Status string `json:"status"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	user, err := h.svc.SetAccess(r.Context(), session.From(r.Context()).UserID, id, in.Role, in.Status)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, user)
}

// setCookies stores both tokens where page scripts cannot read them.
func (h *Handler) setCookies(w http.ResponseWriter, t Tokens) {
	h.cookie(w, session.AccessCookie, t.Access, "/", int(h.access.Seconds()))
	h.cookie(w, session.RefreshCookie, t.Refresh, session.RefreshPath, int(h.ttl.Seconds()))
}

// clearCookies deletes both cookies. A negative age tells the browser to do so.
func (h *Handler) clearCookies(w http.ResponseWriter) {
	h.cookie(w, session.AccessCookie, "", "/", -1)
	h.cookie(w, session.RefreshCookie, "", session.RefreshPath, -1)
}

// cookie sets one cookie. HttpOnly hides it from scripts, Secure keeps it on HTTPS.
func (h *Handler) cookie(w http.ResponseWriter, name, value, path string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: name, Value: value, Path: path, MaxAge: maxAge,
		HttpOnly: true, Secure: h.secure, SameSite: http.SameSiteLaxMode})
}
