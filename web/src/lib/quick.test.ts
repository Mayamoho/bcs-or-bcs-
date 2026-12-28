import { expect, test, vi } from "vitest";
import { answersOf, boardsOf, claimsOf, keepBest, bestOf, pointsOf } from "./quick";
import type { Card } from "./types";

const card = (id: number, body: string, answer: string): Card => ({ question_id: id, body, options: { A: "wrong 1", B: answer, C: "wrong 2", D: "wrong 3" }, correct_option: "B" }) as Card;

test("a claim is true exactly when it shows the right answer", () => {
  const cards = Array.from({ length: 200 }, (_, i) => card(i, "Q", "yes"));
  const claims = claimsOf(cards);
  for (const c of claims) expect(c.answer === "yes").toBe(c.right);
  const right = claims.filter((c) => c.right).length;
  expect(right).toBeGreaterThan(60); // about half of them
  expect(right).toBeLessThan(140);
  expect(new Set(claimsOf(cards, () => 0.99).map((c) => c.answer))).toEqual(new Set(["wrong 3"])); // the last wrong option is reached, too
});

test("points follow the marking of the exam", () => {
  expect(pointsOf(7, 3)).toBe(5.5);
  expect(pointsOf(0, 1)).toBe(-0.5);
});

test("a board has five short questions with different answers", () => {
  const cards = [card(1, "Which of the following is a metal?", "Iron"), card(2, "x".repeat(90), "long"), card(3, "Capital of Japan?", "Tokyo"), card(4, "Largest city of Japan?", "Tokyo"), ...Array.from({ length: 12 }, (_, i) => card(10 + i, `Question ${i}`, `Answer ${i}`))];
  const boards = boardsOf(cards);
  expect(boards.map((b) => b.length)).toEqual([5, 5]); // 13 questions fit, so there are two full boards
  const first = boards[0].map((c) => c.question_id);
  expect(first).toContain(3);
  expect(first).not.toContain(1); // needs its options
  expect(first).not.toContain(4); // the same answer as number 3
  expect(answersOf(boards[0]).map((a) => a.id).sort((a, b) => a - b)).toEqual([...first].sort((a, b) => a - b));
  expect(boardsOf(cards.slice(0, 4))).toEqual([]);
});

test("the best result stays on the device", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  expect(bestOf("rapid")).toBeNull();
  expect([keepBest("rapid", 4), keepBest("rapid", 4), keepBest("rapid", 6.5)]).toEqual([true, false, true]);
  expect(bestOf("rapid")).toBe(6.5);
  expect([keepBest("match", 40, true), keepBest("match", 55, true), keepBest("match", 31, true)]).toEqual([true, false, true]); // fewer seconds are better
});
