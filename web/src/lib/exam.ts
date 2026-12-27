// The logic of a running exam without any screen code, so it is easy to test.
import type { Change, ExamQuestion, ExamView, Letter } from "./types";

/** What the learner did with one question. */
export type Answer = { selected: Letter | null; marked: boolean; guess: boolean };

/** Answers waiting to be sent, by position. A newer change replaces an older one. */
export type Outbox = Record<number, Change>;

/** The name under which one exam is stored on the phone. */
const key = (examId: string) => `bcs-outbox-${examId}`;

/** Reads unsent answers from the phone. Broken or missing data means "none". */
export function loadOutbox(examId: string, storage: Storage = localStorage): Outbox {
  try {
    return JSON.parse(storage.getItem(key(examId)) ?? "{}") as Outbox;
  } catch {
    return {};
  }
}

/** Keeps unsent answers on the phone, so a refresh or a dead battery loses nothing. */
export function saveOutbox(examId: string, box: Outbox, storage: Storage = localStorage) {
  try {
    if (Object.keys(box).length === 0) storage.removeItem(key(examId));
    else storage.setItem(key(examId), JSON.stringify(box));
  } catch {
    // Private mode or a full phone: answers still live in memory and are sent as usual.
  }
}

/** Every change gets a higher number than all before it, even if the phone's clock goes back. */
export const nextSeq = (last: number, now = Date.now()) => Math.max(last + 1, now);

/** Removes the changes that the server has saved. Newer edits made meanwhile stay. */
export function acknowledge(box: Outbox, sent: Change[]): Outbox {
  const left = { ...box };
  for (const c of sent) if (left[c.position]?.client_seq === c.client_seq) delete left[c.position];
  return left;
}

/** Combines the saved answers of the server with unsent ones from the phone. */
export function mergeAnswers(questions: ExamQuestion[], box: Outbox): Record<number, Answer> {
  const answers: Record<number, Answer> = {};
  for (const q of questions) {
    const local = box[q.position]; // unsent means newer than what the server knows
    answers[q.position] = local
      ? { selected: local.selected_option, marked: local.is_marked, guess: local.is_guess }
      : { selected: q.selected_option, marked: q.is_marked, guess: q.is_guess };
  }
  return answers;
}

/** The highest change number seen so far, on the server or on the phone. */
export const highestSeq = (view: ExamView, box: Outbox) => Math.max(view.last_seq, 0, ...Object.values(box).map((c) => c.client_seq));

/** Milliseconds left. `deadline` and `now` use the same clock, which starts when the page opens. */
export const timeLeft = (deadline: number, now: number) => Math.max(deadline - now, 0);

/** 1450000 becomes "24:10". It rounds up, so the clock shows 00:00 only when time is over. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return (h > 0 ? `${h}:` : "") + `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

/** Counts for the palette and the submit dialog. */
export function countAnswers(answers: Record<number, Answer>) {
  const all = Object.values(answers);
  const answered = all.filter((a) => a.selected).length;
  return { answered, left: all.length - answered, marked: all.filter((a) => a.marked).length };
}

/** Wait before the next try after failures: 2, 4, 8 and at most 15 seconds. */
export const retryDelay = (failures: number) => Math.min(1000 * 2 ** failures, 15000);
