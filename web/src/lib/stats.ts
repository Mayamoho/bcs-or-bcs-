// Pure calculations for the result, progress and coach pages. No component code, so they are easy to test.
import { inputDay } from "./dates";
import type { CardSummary, ModeStatus, Overview, Shelves, Tally } from "./types";

/** The real preliminary: 200 questions in two hours, half a mark off for a wrong answer. */
export const REAL = { questions: 200, secondsEach: 36, penalty: 0.5 };

/** Marks that a subject or topic brought in one exam. */
export const wonMarks = (x: Tally, right: number, wrong: number) => x.correct * right - x.wrong * wrong;

/** Marks that got away: every question that was not right, plus the deductions. */
export const lostMarks = (x: Tally, right: number, wrong: number) => (x.wrong + x.skipped) * right + x.wrong * wrong;

/** Marks to expect from a subject in the real exam, when the learner goes on like this. */
export const expected = (marks: number, x?: Tally) => (x?.total ? (marks * (x.correct - REAL.penalty * x.wrong)) / x.total : 0);

/** Which part of the misses is answered wrong and not left empty. Without data we assume 70%. */
export const careless = (x?: Tally) => (x && x.wrong + x.skipped > 0 ? x.wrong / (x.wrong + x.skipped) : 0.7);

/** Marks of a subject in the real exam, if the learner reaches this share of right answers. */
export const planned = (marks: number, share: number, x?: Tally) => marks * (share - REAL.penalty * careless(x) * (1 - share));

/** Real marks that depend on one topic. The practice so far shows how large the topic is in its subject. */
export const topicStake = (topic: Tally, subject?: Tally) => (subject?.total ? ((subject.syllabus_marks ?? 0) * topic.total * (1 - topic.accuracy)) / subject.total : 0);

/** Rounds the marks of all subjects, so that the whole numbers add up to the given total. */
export function wholeMarks(rows: { value: number; most: number }[], total: number): number[] {
  const out = rows.map((r) => Math.min(Math.max(Math.round(r.value), 0), r.most));
  total = Math.round(total);
  for (let sum = out.reduce((a, b) => a + b, 0); sum !== total; ) {
    const up = sum < total ? 1 : -1;
    // change the number that rounding has moved furthest in the other direction
    const free = out.map((n, i) => i).filter((i) => (up > 0 ? out[i] < rows[i].most : out[i] > 0));
    if (!free.length) break; // the total does not fit into these subjects
    const pick = free.reduce((a, b) => ((rows[b].value - out[b]) * up > (rows[a].value - out[a]) * up ? b : a));
    out[pick] += up;
    sum += up;
  }
  return out;
}

/** The groups of the topic list. One or two answers say nothing yet. */
export const TOPIC_GROUPS = ["weak", "fair", "strong", "new"] as const;
export const groupOf = (x: Tally): (typeof TOPIC_GROUPS)[number] => (x.total < 3 ? "new" : x.accuracy < 0.5 ? "weak" : x.accuracy < 0.75 ? "fair" : "strong");

/** A subject on the way to the target. Tenths are right answers out of ten. */
export type Leg = { id: number; marks: number; tally?: Tally; now: number; goal: number };

/** The first position: as good as the learner is now. */
export const legOf = (id: number, marks: number, tally?: Tally): Leg => {
  const now = Math.round((tally?.accuracy ?? 0) * 10);
  return { id, marks, tally, now, goal: now };
};

/** Marks to expect from a subject when its goal is reached. */
export const legMarks = (x: Leg) => (x.goal === x.now ? expected(x.marks, x.tally) : planned(x.marks, x.goal / 10, x.tally));

/** The next goal of a subject. A subject without any practice starts with half of the answers right. */
export const nextGoal = (x: Leg) => (!x.tally?.total && x.goal === 0 ? 5 : x.goal + 1);

/** The easiest way to a target: again and again one more right answer out of ten, where it brings
    the most marks and there is still much to learn. Nobody has to know everything, so 9 is the end. */
export function route(legs: Leg[], target: number): Leg[] {
  const out = legs.map((x) => ({ ...x }));
  const total = () => out.reduce((sum, x) => sum + legMarks(x), 0);
  while (total() < target) {
    let best: Leg | undefined;
    let top = 0;
    for (const x of out) {
      const goal = nextGoal(x);
      if (goal > 9) continue;
      // marks for each step, and the closer to ten the harder it gets
      const worth = ((legMarks({ ...x, goal }) - legMarks(x)) / (goal - x.goal)) * (1 - x.goal / 10);
      if (worth > top) [best, top] = [x, worth];
    }
    if (!best) break; // 9 of 10 everywhere, and still not enough
    best.goal = nextGoal(best);
  }
  return out;
}

/** One job for today. The page writes the sentence, the API starts the exam. Cards have no exam. */
export type Mission = { kind: "vault" | "practice" | "cards" | "run" | "mock"; mode: string; subject_id?: number; topic_id?: number; count?: number; name?: { name: string; name_bn: string }; done: boolean };

/** So many flashcards are enough for one day. */
export const DAILY_CARDS = 10;

/** Three or four jobs for today: mistakes, the most expensive subject, a few cards, then speed. */
export function missions(overview: Overview, shelves: Shelves, modes: ModeStatus[], cards: CardSummary | null, now: Date): Mission[] {
  const today = inputDay(now.toISOString()); // the day in Dhaka
  const done = (mode: string) => overview.recent.some((e) => e.mode === mode && inputDay(e.submitted_at) === today);
  const may = (mode: string) => modes.some((m) => m.mode === mode && !m.pro_only);
  const out: Mission[] = [];
  // the topic with the most open questions
  const topic = shelves.subjects.flatMap((s) => s.topics).sort((a, b) => b.active - a.active)[0];
  if (topic?.active && may("vault_retry")) out.push({ kind: "vault", mode: "vault_retry", topic_id: topic.id, count: Math.min(topic.active, modes.find((m) => m.mode === "vault_retry")?.question_count ?? topic.active), name: topic, done: done("vault_retry") });
  // Pro knows the marks at stake; Free uses the subject with the most mistakes
  const stake = overview.subjects?.[0];
  const shelf = [...shelves.subjects].sort((a, b) => b.active - a.active)[0];
  const subject = stake ? { id: stake.subject_id, name: stake.subject, name_bn: stake.subject_bn } : shelf;
  if (may("daily_practice")) out.push({ kind: "practice", mode: "daily_practice", subject_id: subject?.id, name: subject, done: done("daily_practice") });
  if (cards) out.push({ kind: "cards", mode: "", count: DAILY_CARDS, done: cards.reviewed_today >= DAILY_CARDS });
  // Friday is free for most people: time for a full mock
  const friday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "Asia/Dhaka" }).format(now) === "Friday";
  const mode = friday && may("full_mock") ? "full_mock" : "quick_run";
  if (may(mode)) out.push({ kind: mode === "full_mock" ? "mock" : "run", mode, done: done(mode) });
  return out;
}
