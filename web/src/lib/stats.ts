// Pure calculations for the result, progress and coach pages. No component code, so they are easy to test.
import { inputDay } from "./dates";
import type { ModeStatus, Overview, Shelves, Tally } from "./types";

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

/** Three levels with their own word and colour. */
export const level = (share: number) => (share < 0.5 ? "weak" : share < 0.75 ? "fair" : "strong");

/** One job for today. The page writes the sentence, the API starts the exam. */
export type Mission = { kind: "vault" | "practice" | "run" | "mock"; mode: string; subject_id?: number; topic_id?: number; count?: number; name?: { name: string; name_bn: string }; done: boolean };

/** Two or three jobs for today: mistakes first, then the most expensive subject, then speed. */
export function missions(overview: Overview, shelves: Shelves, modes: ModeStatus[], now: Date): Mission[] {
  const today = inputDay(now.toISOString()); // the day in Dhaka
  const done = (mode: string) => overview.recent.some((e) => e.mode === mode && inputDay(e.submitted_at) === today);
  const may = (mode: string) => modes.some((m) => m.mode === mode && !m.pro_only);
  const out: Mission[] = [];
  // the topic with the most open questions
  const topic = shelves.subjects.flatMap((s) => s.topics).sort((a, b) => b.active - a.active)[0];
  if (topic?.active && may("vault_retry")) out.push({ kind: "vault", mode: "vault_retry", topic_id: topic.id, count: Math.min(topic.active, 20), name: topic, done: done("vault_retry") });
  // Pro knows the marks at stake; Free uses the subject with the most mistakes
  const stake = overview.subjects?.[0];
  const shelf = [...shelves.subjects].sort((a, b) => b.active - a.active)[0];
  const subject = stake ? { id: stake.subject_id, name: stake.subject, name_bn: stake.subject_bn } : shelf;
  if (may("daily_practice")) out.push({ kind: "practice", mode: "daily_practice", subject_id: subject?.id, name: subject, done: done("daily_practice") });
  // Friday is free for most people: time for a full mock
  const friday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "Asia/Dhaka" }).format(now) === "Friday";
  const mode = friday && may("full_mock") ? "full_mock" : "quick_run";
  if (may(mode)) out.push({ kind: mode === "full_mock" ? "mock" : "run", mode, done: done(mode) });
  return out;
}
