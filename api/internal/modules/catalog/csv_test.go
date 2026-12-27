package catalog

import (
	"bytes"
	"strings"
	"testing"

	"github.com/Mayamoho/bcs-or-bcs-/api/seed"
)

func TestSuppliedDataset(t *testing.T) {
	rows, bad, err := ParseCSV(bytes.NewReader(seed.Official))
	if err != nil || len(bad) != 0 || len(rows) != 50 {
		t.Fatalf("rows %d, bad %v, error %v", len(rows), bad, err)
	}
	perSubject, bangla := map[string]int{}, 0
	for _, r := range rows {
		perSubject[r.Subject]++
		if Language(r.Body) == "bn" {
			bangla++
		}
	}
	if len(perSubject) != 10 || bangla == 0 {
		t.Errorf("subjects %v, Bangla questions %d", perSubject, bangla)
	}
	for name := range perSubject {
		if _, known := officialSubjects[name]; !known {
			t.Errorf("no syllabus marks for %q", name)
		}
	}
}

func TestSampleQuestionsAddUpToAFullMock(t *testing.T) {
	sample, bad, err := ParseCSV(bytes.NewReader(seed.Sample))
	if err != nil || len(bad) != 0 {
		t.Fatalf("bad %v, error %v", bad, err)
	}
	official, _, _ := ParseCSV(bytes.NewReader(seed.Official))
	perSubject, seen := map[string]int{}, map[string]bool{}
	for _, r := range append(official, sample...) {
		if seen[r.Body] && r.Body != "Which is the odd one out?" { // the options make that one unique
			t.Errorf("repeated question: %s", r.Body)
		}
		seen[r.Body] = true
		perSubject[r.Subject]++
	}
	total := 0
	for name, info := range officialSubjects {
		total += info.Marks
		if need := (info.Marks + 1) / 2; perSubject[name] < need { // half of 200 marks = 100 questions
			t.Errorf("%s has %d questions, a full mock needs %d", name, perSubject[name], need)
		}
	}
	if total != 200 {
		t.Errorf("syllabus marks add up to %d", total)
	}
	for _, r := range sample {
		if r.Explanation == "" || r.SimpleExample == "" {
			t.Errorf("line %d has no explanation or example", r.Line)
		}
	}
}

func TestParseCSVReportsBadRows(t *testing.T) {
	const header = "\ufeffid,subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation\n"
	rows, bad, err := ParseCSV(strings.NewReader(header +
		"1,S,T,Good one?,a,b,c,d,a,x\n" + // a small letter is accepted
		"2,S,T,No answer?,a,b,c,d,E,x\n" +
		"3,S,T,Same options?,a,a,c,d,A,x\n" +
		"4,S,T,Missing option?,a,b,c,,A,x\n" +
		"5,,T,No subject?,a,b,c,d,A,x\n" +
		"6,S,T,\"Quoted, with comma\",a,b,c,d,D,x\n"))
	if err != nil || len(rows) != 2 || rows[0].Correct != "A" || rows[1].Body != "Quoted, with comma" {
		t.Fatalf("rows %+v, error %v", rows, err)
	}
	if len(bad) != 4 || bad[0].Line != 3 || bad[3].Line != 6 {
		t.Errorf("bad rows = %+v", bad)
	}
	if _, _, err := ParseCSV(strings.NewReader("id,question\n1,x\n")); err == nil {
		t.Error("a file without the needed columns must be refused")
	}
	if _, _, err := ParseCSV(strings.NewReader("")); err == nil {
		t.Error("an empty file must be refused")
	}
}
