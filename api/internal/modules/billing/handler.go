package billing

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

// Public registers the plan list, which visitors can see.
func (h *Handler) Public(r chi.Router) { r.Get("/plans", httpx.Handle(h.plans)) }

// Private registers checkout and subscription routes.
func (h *Handler) Private(r chi.Router) {
	r.Get("/subscription", httpx.Handle(h.status))
	r.Post("/checkout/preview", httpx.Handle(h.preview))
	r.Post("/checkout", httpx.Handle(h.checkout))
	r.Get("/checkout/{id}", httpx.Handle(h.payment))
	r.Post("/checkout/{id}/complete", httpx.Handle(h.complete))
}

// Admin registers money routes for admins.
func (h *Handler) Admin(r chi.Router) {
	r.Get("/plans", httpx.Handle(h.allPlans))
	r.Put("/plans/{code}", httpx.Handle(h.savePlan))
	r.Get("/coupons", httpx.Handle(h.coupons))
	r.Put("/coupons/{code}", httpx.Handle(h.saveCoupon))
	r.Get("/subscriptions", httpx.Handle(h.subscriptions))
	r.Post("/users/{id}/grant", httpx.Handle(h.grant))
}

func (h *Handler) plans(w http.ResponseWriter, r *http.Request) error {
	plans, err := h.svc.Plans(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, plans)
}

func (h *Handler) allPlans(w http.ResponseWriter, r *http.Request) error {
	plans, err := h.svc.AllPlans(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, plans)
}

func (h *Handler) status(w http.ResponseWriter, r *http.Request) error {
	st, err := h.svc.Status(r.Context(), session.From(r.Context()).UserID)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, st)
}

func (h *Handler) preview(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		PlanCode   string `json:"plan_code"`
		CouponCode string `json:"coupon_code"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	quote, err := h.svc.Preview(r.Context(), in.PlanCode, in.CouponCode)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, quote)
}

func (h *Handler) checkout(w http.ResponseWriter, r *http.Request) error {
	var in CheckoutInput
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	pay, err := h.svc.Checkout(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusCreated, pay)
}

func (h *Handler) payment(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This payment")
	}
	pay, err := h.svc.Payment(r.Context(), session.From(r.Context()).UserID, id)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, pay)
}

func (h *Handler) complete(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This payment")
	}
	var in struct {
		Outcome string `json:"outcome"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	pay, err := h.svc.Complete(r.Context(), session.From(r.Context()).UserID, id, in.Outcome)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, pay)
}

func (h *Handler) savePlan(w http.ResponseWriter, r *http.Request) error {
	var in Plan
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	in.Code = chi.URLParam(r, "code") // the address decides which plan changes
	plan, err := h.svc.SavePlan(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, plan)
}

func (h *Handler) coupons(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.Coupons(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

func (h *Handler) saveCoupon(w http.ResponseWriter, r *http.Request) error {
	var in Coupon
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	in.Code = chi.URLParam(r, "code")
	coupon, err := h.svc.SaveCoupon(r.Context(), session.From(r.Context()).UserID, in)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, coupon)
}

func (h *Handler) subscriptions(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.Subscriptions(r.Context(), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

func (h *Handler) grant(w http.ResponseWriter, r *http.Request) error {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		return apperr.NotFound("This user")
	}
	var in struct {
		Days int `json:"days"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	if err := h.svc.Grant(r.Context(), session.From(r.Context()).UserID, id, in.Days); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}
