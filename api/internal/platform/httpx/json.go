// Package httpx holds small helpers shared by all HTTP handlers.
package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
)

// maxBody is the largest JSON body accepted. It stops memory abuse.
const maxBody = 1 << 20 // 1 MB

// HandlerFunc is a handler that may return an error, so handlers need no
// repeated "write the error and return" code.
type HandlerFunc func(w http.ResponseWriter, r *http.Request) error

// Handle adapts a HandlerFunc to the standard library.
func Handle(h HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := h(w, r); err != nil {
			WriteError(w, r, err) // one place decides how every error looks
		}
	}
}

// JSON writes a value with a status code.
func JSON(w http.ResponseWriter, status int, value any) error {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store") // answers are personal, so no proxy may keep them
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Error("could not write response", "error", err) // too late to change the status
	}
	return nil
}

// Decode reads a JSON body into dst and rejects unknown fields and extra data.
func Decode(w http.ResponseWriter, r *http.Request, dst any) error {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))
	dec.DisallowUnknownFields() // a misspelled field should fail loudly
	if err := dec.Decode(dst); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			return apperr.New(http.StatusRequestEntityTooLarge, "BAD_REQUEST", "The request is too large.")
		}
		return apperr.BadRequest("The request body is not valid.")
	}
	// Exactly one JSON value is allowed.
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return apperr.BadRequest("The request body is not valid.")
	}
	return nil
}

// WriteError turns any error into the same JSON shape.
func WriteError(w http.ResponseWriter, r *http.Request, err error) {
	e := apperr.From(err)
	if e == nil {
		// Unknown error: log the detail, tell the user nothing internal.
		slog.ErrorContext(r.Context(), "request failed", "request_id", RequestID(r.Context()), "path", r.URL.Path, "error", err)
		e = apperr.New(http.StatusInternalServerError, "INTERNAL", "Something went wrong on our side. Please try again.")
	}
	body := map[string]any{"code": e.Code, "message": e.Message, "request_id": RequestID(r.Context())}
	if len(e.Fields) > 0 {
		body["fields"] = e.Fields
	}
	_ = JSON(w, e.Status, map[string]any{"error": body})
}

// Page describes one page of a list.
type Page struct {
	Number int
	Size   int
}

// Offset is the number of rows to skip in SQL.
func (p Page) Offset() int { return (p.Number - 1) * p.Size }

// ReadPage reads ?page= and ?size= and keeps them inside safe limits.
func ReadPage(r *http.Request) Page {
	p := Page{Number: QueryInt(r, "page", 1), Size: QueryInt(r, "size", 20)}
	p.Number = min(max(p.Number, 1), 10000) // huge page numbers would make slow queries
	p.Size = min(max(p.Size, 1), 100)
	return p
}

// QueryInt reads a number from the query string.
func QueryInt(r *http.Request, key string, fallback int) int {
	if v, err := strconv.Atoi(r.URL.Query().Get(key)); err == nil {
		return v
	}
	return fallback
}

// List is the standard answer for paged lists.
type List[T any] struct {
	Items []T `json:"items"`
	Total int `json:"total"`
	Page  int `json:"page"`
	Size  int `json:"size"`
}

// NewList builds a List and never returns null for an empty one.
func NewList[T any](items []T, total int, p Page) List[T] {
	if items == nil {
		items = []T{}
	}
	return List[T]{Items: items, Total: total, Page: p.Number, Size: p.Size}
}
