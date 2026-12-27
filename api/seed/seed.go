// Package seed embeds the question files, so the server needs no extra files.
package seed

import _ "embed"

// Official is the dataset supplied by MARKORA SOLUTIONS, unchanged.
//
//go:embed MARKORA_BCS_50_MCQ_Dataset.csv
var Official []byte

// Sample holds extra questions written for this project. They fill the 100-question mock.
//
//go:embed sample_questions.csv
var Sample []byte

// Examples holds one simple example for each official question, by external reference.
//
//go:embed official_examples.csv
var Examples []byte
