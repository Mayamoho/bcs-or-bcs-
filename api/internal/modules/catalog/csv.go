// Package catalog owns subjects, topics, questions and reports about them.
package catalog

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"slices"
	"strconv"
	"strings"
	"unicode"
)

// Row is one question as it appears in a CSV file.
type Row struct {
	Line          int // line in the file, used in error messages
	ID            string
	Subject       string
	Topic         string
	Body          string
	Options       [4]string
	Correct       string
	Explanation   string
	SimpleExample string // optional column
	BCS           int    // optional column "bcs_no": the past exam that asked this
}

// RowError names a line that could not be used.
type RowError struct {
	Line    int    `json:"line"`
	Message string `json:"message"`
}

// required lists the columns of the supplied dataset.
var required = []string{"subject", "topic", "question", "option_a", "option_b", "option_c", "option_d", "correct_answer"}

// ParseCSV reads questions. Bad lines are collected and good lines are kept, so
// one typing mistake does not block a whole file.
func ParseCSV(r io.Reader) ([]Row, []RowError, error) {
	reader := csv.NewReader(r)
	reader.FieldsPerRecord = -1 // we report wrong column counts ourselves
	header, err := reader.Read()
	if err != nil {
		return nil, nil, errors.New("the file is empty or is not a CSV file")
	}
	col := map[string]int{} // column name -> position, so the order does not matter
	for i, name := range header {
		name = strings.TrimPrefix(name, "\ufeff") // Excel adds an invisible mark at the start
		col[strings.ToLower(strings.TrimSpace(name))] = i
	}
	for _, name := range required {
		if _, ok := col[name]; !ok {
			return nil, nil, fmt.Errorf("the column %q is missing", name)
		}
	}
	var rows []Row
	var bad []RowError
	for {
		record, err := reader.Read()
		if errors.Is(err, io.EOF) {
			return rows, bad, nil
		}
		line, _ := reader.FieldPos(0)
		if err != nil {
			var pe *csv.ParseError
			if errors.As(err, &pe) {
				line = pe.StartLine
			}
			bad = append(bad, RowError{line, "The line is not valid CSV."})
			continue
		}
		get := func(name string) string { // empty when the column or the value is absent
			if i, ok := col[name]; ok && i < len(record) {
				return strings.TrimSpace(record[i])
			}
			return ""
		}
		row := Row{Line: line, ID: get("id"), Subject: get("subject"), Topic: get("topic"), Body: get("question"),
			Options: [4]string{get("option_a"), get("option_b"), get("option_c"), get("option_d")},
			Correct: strings.ToUpper(get("correct_answer")), Explanation: get("explanation"), SimpleExample: get("simple_example")}
		if text := get("bcs_no"); text != "" {
			if row.BCS, err = strconv.Atoi(text); err != nil || row.BCS < 10 || row.BCS > 99 {
				bad = append(bad, RowError{line, "The BCS number must be a number such as 46, or empty."})
				continue
			}
		}
		if msg := row.problem(); msg != "" {
			bad = append(bad, RowError{line, msg})
			continue
		}
		rows = append(rows, row)
	}
}

// problem returns a message for an unusable row, or an empty text.
func (r Row) problem() string {
	switch {
	case r.Subject == "" || r.Topic == "":
		return "Subject and topic are required."
	case len([]rune(r.Body)) < 3 || len([]rune(r.Body)) > 2000:
		return "The question must have 3 to 2,000 characters."
	case slices.Contains(r.Options[:], ""):
		return "All four options are required."
	case !slices.Contains([]string{"A", "B", "C", "D"}, r.Correct):
		return "The correct answer must be A, B, C or D."
	}
	seen := map[string]bool{}
	for _, o := range r.Options {
		if seen[o] {
			return "Two options are the same."
		}
		seen[o] = true
	}
	return ""
}

// Language returns "bn" when the text contains Bangla letters, otherwise "en".
func Language(text string) string {
	if strings.ContainsFunc(text, func(c rune) bool { return unicode.Is(unicode.Bengali, c) }) {
		return "bn"
	}
	return "en"
}
