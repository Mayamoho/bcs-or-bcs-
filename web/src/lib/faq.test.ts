import { expect, test } from "vitest";
import { faq, findAnswers } from "./faq";
import { minutesOf, paces, quizBody, quizSizes } from "./quiz";

const all = faq.flatMap((g) => g.items);

test("every answer exists in both languages, and no question appears twice", () => {
  for (const x of all) {
    expect(x.q.bn, x.q.en).toMatch(/[\u0980-\u09ff]/);
    expect(x.a.bn, x.q.en).toMatch(/[\u0980-\u09ff]/);
    expect(x.q.en + x.a.en).not.toMatch(/[\u0980-\u09ff]/);
  }
  expect(new Set(all.map((x) => x.q.en)).size).toBe(all.length);
});

test("a search looks at questions and answers and forgets empty groups", () => {
  expect(findAnswers("", "en")).toHaveLength(faq.length);
  const found = findAnswers("  NEGATIVE ", "en").flatMap((g) => g.items);
  expect(found.length).toBeGreaterThan(0);
  for (const x of found) expect((x.q.en + x.a.en).toLowerCase()).toContain("negative");
  expect(findAnswers("xyzxyz", "bn")).toEqual([]);
});

test("a quiz says how long it takes, and at least one minute", () => {
  expect(minutesOf(20, paces.exam)).toBe(12);
  expect(minutesOf(5, 10)).toBe(1);
  expect(minutesOf(100, paces.calm)).toBe(100);
});

test("mistakes and saved questions are a retry of the vault, everything else an own quiz", () => {
  expect(quizBody("all", [], 20, 36)).toEqual({ mode: "custom", count: 20, seconds_each: 36 });
  expect(quizBody("past", [3, 1], 10, 20)).toEqual({ mode: "custom", from: "past", subject_ids: [3, 1], count: 10, seconds_each: 20 });
  expect(quizBody("mistakes", [2], 30, 60)).toEqual({ mode: "vault_retry", subject_ids: [2], count: 30, seconds_each: 60 });
  expect(quizBody("saved", [], 5, 36)).toEqual({ mode: "vault_retry", set: "saved", count: 5, seconds_each: 36 });
});

test("Free quizzes offer the admin limit even below the usual first option", () => {
  expect(quizSizes(7)).toEqual([7, 10, 20, 30, 50, 100]);
  expect(quizSizes(30)).toEqual([10, 20, 30, 50, 100]);
});
