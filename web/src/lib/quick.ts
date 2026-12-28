// The rules of the quick games. No component code, so they are easy to test.
import { shuffled } from "./demo";
import { LETTERS, type Card } from "./types";

// ---------------------------------------------------------------- 60-second round

/** A question with one answer. The learner says whether it is the right one. */
export type Claim = { card: Card; answer: string; right: boolean };

/** Half of the claims are true, in random order. */
export const claimsOf = (cards: Card[], random: () => number = Math.random): Claim[] =>
  cards.map((card) => {
    const right = random() < 0.5;
    const others = LETTERS.filter((l) => l !== card.correct_option);
    const letter = right ? card.correct_option : others[Math.floor(random() * others.length)];
    return { card, answer: card.options[letter], right };
  });

/** One point for a right call, half a point off for a wrong one. */
export const pointsOf = (right: number, wrong: number) => right - wrong * 0.5;

// ---------------------------------------------------------------- match the pairs

export const PAIRS = 5;
export const BOARDS = 3;

/** Questions that make no sense without their four options, for example "Which of these is not ...?" */
const needsOptions = /নিচের|নিম্নের|কোনটি নয়|কোনটিতে|which (one )?of|following|\bnot\b|\?.*\?/i;

/** Boards of five questions and five answers. All answers of a board differ. */
export function boardsOf(cards: Card[]): Card[][] {
  const answer = (c: Card) => c.options[c.correct_option];
  const boards: Card[][] = [];
  let board: Card[] = [];
  for (const c of cards) {
    if (c.body.length > 85 || answer(c).length > 30 || needsOptions.test(c.body) || board.some((x) => answer(x) === answer(c))) continue;
    board.push(c);
    if (board.length === PAIRS) {
      boards.push(board);
      board = [];
      if (boards.length === BOARDS) break;
    }
  }
  return boards;
}

/** The answers of a board in another order. */
export const answersOf = (board: Card[]) => shuffled(board).map((c) => ({ id: c.question_id, text: c.options[c.correct_option] }));

// ---------------------------------------------------------------- the best result on this device

const PREFIX = "bcs-best-";

/** The best result so far, or null. */
export function bestOf(game: string): number | null {
  try {
    const value = localStorage.getItem(PREFIX + game);
    return value === null || Number.isNaN(Number(value)) ? null : Number(value);
  } catch {
    return null; // storage is blocked
  }
}

/** Keeps a result if it beats the old one. `low` means that a small number is better. */
export function keepBest(game: string, value: number, low = false): boolean {
  const old = bestOf(game);
  if (old !== null && (low ? value >= old : value <= old)) return false;
  try {
    localStorage.setItem(PREFIX + game, String(value));
  } catch {
    // storage is blocked; the record lasts until the page closes
  }
  return true;
}
