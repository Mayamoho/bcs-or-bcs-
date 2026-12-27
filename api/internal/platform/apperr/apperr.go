// Package apperr defines the errors a service can return to a user.
// A service says what went wrong; the HTTP layer turns it into a status code.
package apperr

import (
	"errors"
	"net/http"
)

// Error is safe to show to the user. Anything else becomes a general message.
type Error struct {
	Status  int               // HTTP status code
	Code    string            // stable code the web app can check, e.g. PLAN_LIMIT
	Message string            // plain sentence for people
	Fields  map[string]string // problem per form field, if any
}

// Error makes the type usable as a normal Go error.
func (e *Error) Error() string { return e.Code + ": " + e.Message }

// New creates an error with a status, a code and a message.
func New(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

// Helpers for the common cases keep the service code short.

// BadRequest: the request itself is broken, for example no valid JSON (400).
func BadRequest(msg string) *Error { return New(http.StatusBadRequest, "BAD_REQUEST", msg) }

// Unauthorized: there is no valid login (401).
func Unauthorized(msg string) *Error { return New(http.StatusUnauthorized, "UNAUTHORIZED", msg) }

// Forbidden: the login is valid, but the role may not do this (403).
func Forbidden(msg string) *Error { return New(http.StatusForbidden, "FORBIDDEN", msg) }

// NotFound: it does not exist, or it belongs to somebody else (404).
func NotFound(what string) *Error {
	return New(http.StatusNotFound, "NOT_FOUND", what+" was not found.")
}

// Conflict: the request is fine, but not possible right now (409).
func Conflict(code, msg string) *Error { return New(http.StatusConflict, code, msg) }

// ProRequired tells a Free learner that a feature needs a subscription (HTTP 402).
func ProRequired(msg string) *Error { return New(http.StatusPaymentRequired, "PRO_REQUIRED", msg) }

// Validation reports problems for one or more form fields (HTTP 422).
func Validation(fields map[string]string) *Error {
	return &Error{Status: http.StatusUnprocessableEntity, Code: "VALIDATION", Message: "Please check the highlighted fields.", Fields: fields}
}

// From finds an *Error inside err, or returns nil when there is none.
func From(err error) *Error {
	var e *Error
	if errors.As(err, &e) {
		return e
	}
	return nil
}
