// Package seed embeds the question files, so the server needs no extra files.
package seed

import _ "embed"

// Official is the dataset supplied by MARKORA SOLUTIONS, unchanged.
//
//go:embed MARKORA_BCS_50_MCQ_Dataset.csv
var Official []byte

// Past holds questions about facts that a past BCS exam asked. The column bcs_no names the exam.
// Wording, options and explanations are our own.
//
//go:embed past_questions.csv
var Past []byte

// Examples holds one simple example for each official question, by external reference.
//
//go:embed official_examples.csv
var Examples []byte

// Sources holds web pages that confirm the answers. A script opened every page and looked
// for the answer in its text (28 and 29 December 2026).
// 443 of the 895 questions have such a page.
//
//go:embed sources.csv
var Sources []byte
