import { expect, test } from "vitest";
import { fromFiles } from "../../scripts/demo-questions.mjs";
import { guessValue, shuffled } from "./demo";
import questions from "./demo-questions.json";

test("the questions on the first page are the supplied dataset", () => {
  expect(questions).toHaveLength(50);
  expect(questions).toEqual(fromFiles()); // after a change of the CSV: node scripts/demo-questions.mjs
});

test("a new order keeps every question exactly once", () => {
  const mixed = shuffled(questions);
  expect(mixed).not.toEqual(questions);
  expect(new Set(mixed)).toEqual(new Set(questions));
});

test("a guess is worth more with every option that is ruled out", () => {
  expect([0, 1, 2, 3].map(guessValue)).toEqual([-0.125, 0, 0.25, 1]);
});
