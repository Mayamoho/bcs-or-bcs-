package catalog

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/Mayamoho/bcs-or-bcs-/api/internal/contracts"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/apperr"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/httpx"
	"github.com/Mayamoho/bcs-or-bcs-/api/internal/platform/session"
)

// maxImport is the largest CSV file accepted.
const maxImport = 5 << 20 // 5 MB

// Handler exposes the service over HTTP.
type Handler struct{ svc *Service }

// NewHandler creates the handler.
func NewHandler(svc *Service) *Handler { return &Handler{svc} }

// Private registers routes for learners.
func (h *Handler) Private(r chi.Router) {
	r.Get("/subjects", httpx.Handle(h.tree))
	r.Post("/questions/{id}/report", httpx.Handle(h.report))
}

// Editor registers content routes for editors and admins.
func (h *Handler) Editor(r chi.Router) {
	r.Get("/questions", httpx.Handle(h.questions))
	r.Get("/questions/{id}", httpx.Handle(h.question))
	r.Post("/questions", httpx.Handle(h.saveQuestion))
	r.Put("/questions/{id}", httpx.Handle(h.saveQuestion))
	r.Delete("/questions/{id}", httpx.Handle(h.deleteQuestion))
	r.Post("/questions/import", httpx.Handle(h.importCSV))
	r.Post("/subjects", httpx.Handle(h.saveSubject))
	r.Put("/subjects/{id}", httpx.Handle(h.saveSubject))
	r.Delete("/subjects/{id}", httpx.Handle(h.remove("subject")))
	r.Post("/topics", httpx.Handle(h.saveTopic))
	r.Put("/topics/{id}", httpx.Handle(h.saveTopic))
	r.Delete("/topics/{id}", httpx.Handle(h.remove("topic")))
	r.Get("/reports", httpx.Handle(h.reports))
	r.Patch("/reports/{id}", httpx.Handle(h.resolve))
}

// pathID reads the number in the address. It is 0 when the route has none.
func pathID(r *http.Request) (int64, error) {
	raw := chi.URLParam(r, "id")
	if raw == "" {
		return 0, nil
	}
	id, err := strconv.ParseInt(raw, 10, 32)
	if err != nil || id < 1 {
		return 0, apperr.NotFound("This item")
	}
	return id, nil
}

// tree answers GET /subjects with all subjects and their topics.
func (h *Handler) tree(w http.ResponseWriter, r *http.Request) error {
	tree, err := h.svc.Tree(r.Context())
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, tree)
}

// report answers POST /questions/{id}/report from a learner.
func (h *Handler) report(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var in struct {
		Reason string `json:"reason"`
		Note   string `json:"note"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	if err := h.svc.Report(r.Context(), session.From(r.Context()).UserID, id, in.Reason, in.Note); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusCreated, map[string]bool{"ok": true})
}

// questions answers GET /admin/questions with the filters from the address.
func (h *Handler) questions(w http.ResponseWriter, r *http.Request) error {
	f := Filter{Search: r.URL.Query().Get("q"), SubjectID: httpx.QueryInt(r, "subject_id", 0),
		TopicID: httpx.QueryInt(r, "topic_id", 0), Source: r.URL.Query().Get("source")}
	list, err := h.svc.Questions(r.Context(), f, httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// question answers GET /admin/questions/{id}.
func (h *Handler) question(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	q, err := h.svc.Question(r.Context(), id)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, q)
}

// saveQuestion answers POST /admin/questions and PUT /admin/questions/{id}.
func (h *Handler) saveQuestion(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r) // 0 on POST means "add"
	if err != nil {
		return err
	}
	// Only the editable fields are accepted from the form.
	var in struct {
		TopicID       int                `json:"topic_id"`
		Body          string             `json:"body"`
		OptionA       string             `json:"option_a"`
		OptionB       string             `json:"option_b"`
		OptionC       string             `json:"option_c"`
		OptionD       string             `json:"option_d"`
		Correct       string             `json:"correct_option"`
		Explanation   string             `json:"explanation"`
		SimpleExample string             `json:"simple_example"`
		BCS           int                `json:"bcs_no"`
		Sources       []contracts.Source `json:"sources"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	q, err := h.svc.SaveQuestion(r.Context(), session.From(r.Context()).UserID, AdminQuestion{ID: id, TopicID: in.TopicID, Body: in.Body,
		OptionA: in.OptionA, OptionB: in.OptionB, OptionC: in.OptionC, OptionD: in.OptionD, Correct: in.Correct,
		Explanation: in.Explanation, SimpleExample: in.SimpleExample, BCS: in.BCS, Sources: in.Sources})
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, q)
}

// deleteQuestion answers DELETE /admin/questions/{id}. Finished exams keep the question.
func (h *Handler) deleteQuestion(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	if err := h.svc.DeleteQuestion(r.Context(), session.From(r.Context()).UserID, id); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// importCSV reads the file straight from the request body.
func (h *Handler) importCSV(w http.ResponseWriter, r *http.Request) error {
	res, err := h.svc.Import(r.Context(), session.From(r.Context()).UserID, http.MaxBytesReader(w, r.Body, maxImport), "", "admin")
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, res)
}

// saveSubject answers POST /admin/subjects and PUT /admin/subjects/{id}.
func (h *Handler) saveSubject(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var in struct {
		Name          string `json:"name"`
		NameBn        string `json:"name_bn"`
		SyllabusMarks int    `json:"syllabus_marks"`
		SortOrder     int    `json:"sort_order"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	s := SubjectTree{SortOrder: in.SortOrder}
	s.ID, s.Name, s.NameBn, s.SyllabusMarks = int(id), in.Name, in.NameBn, in.SyllabusMarks
	newID, err := h.svc.SaveSubject(r.Context(), session.From(r.Context()).UserID, s)
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]int{"id": newID})
}

// saveTopic answers POST /admin/topics and PUT /admin/topics/{id}.
func (h *Handler) saveTopic(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var in struct {
		SubjectID int    `json:"subject_id"`
		Name      string `json:"name"`
		NameBn    string `json:"name_bn"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	newID, err := h.svc.SaveTopic(r.Context(), session.From(r.Context()).UserID, Topic{ID: int(id), SubjectID: in.SubjectID, Name: in.Name, NameBn: in.NameBn})
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]int{"id": newID})
}

// remove builds a delete handler for subjects or topics.
func (h *Handler) remove(what string) httpx.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) error {
		id, err := pathID(r)
		if err != nil {
			return err
		}
		if err := h.svc.Remove(r.Context(), session.From(r.Context()).UserID, what, int(id)); err != nil {
			return err
		}
		return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
	}
}

// reports answers GET /admin/reports.
func (h *Handler) reports(w http.ResponseWriter, r *http.Request) error {
	list, err := h.svc.Reports(r.Context(), r.URL.Query().Get("status"), httpx.ReadPage(r))
	if err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, list)
}

// resolve answers PATCH /admin/reports/{id}: fixed, or not a problem.
func (h *Handler) resolve(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r)
	if err != nil {
		return err
	}
	var in struct {
		Status string `json:"status"`
	}
	if err := httpx.Decode(w, r, &in); err != nil {
		return err
	}
	if err := h.svc.ResolveReport(r.Context(), session.From(r.Context()).UserID, id, in.Status); err != nil {
		return err
	}
	return httpx.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}
