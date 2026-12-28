import { expect, test } from "vitest";
import { banglaDate, stationOf, stations } from "./bangla";
import { dictionaries } from "./i18n";
import { expected, lostMarks, missions, planned, topicStake, wonMarks } from "./stats";
import type { ModeStatus, Overview, Shelves, Tally } from "./types";

const tally = (x: Partial<Tally>): Tally => ({ subject_id: 1, subject: "Bangla", subject_bn: "", total: 10, correct: 6, wrong: 3, skipped: 1, accuracy: 0.6, before: null, syllabus_marks: 30, ...x });

test("won and lost marks add up to all marks", () => {
  const x = tally({});
  expect(wonMarks(x, 1, 0.5)).toBe(4.5); // 6 - 3 x 0.5
  expect(lostMarks(x, 1, 0.5)).toBe(5.5); // 4 questions and 1.5 marks taken away
});

test("the target starts where the learner is and grows with better answers", () => {
  const x = tally({});
  expect(expected(30, x)).toBeCloseTo(13.5); // 0.45 marks for each question
  expect(planned(30, 0.6, x)).toBeCloseTo(expected(30, x)); // the slider in its first position
  expect(planned(30, 1, x)).toBe(30);
  expect(planned(30, 0.8, x)).toBeGreaterThan(planned(30, 0.7, x));
  expect(expected(30, undefined)).toBe(0); // not practised yet
});

test("the topics of a subject share its marks at stake", () => {
  const subject = tally({ total: 10, correct: 5, accuracy: 0.5, marks_at_stake: 15 });
  const topics = [tally({ total: 6, correct: 2, accuracy: 2 / 6 }), tally({ total: 4, correct: 3, accuracy: 0.75 })];
  expect(topics.reduce((sum, t) => sum + topicStake(t, subject), 0)).toBeCloseTo(15);
});

test("the Bangla date follows the calendar of Bangladesh", () => {
  const short = (iso: string) => { const b = banglaDate(iso); return `${b.day} ${b.nameEn} ${b.year}`; };
  expect(short("2026-04-14")).toBe("1 Boishakh 1433"); // new year
  expect(short("2026-04-13")).toBe("30 Choitro 1432");
  expect(short("2026-12-19")).toBe("4 Poush 1433"); // printed on a newspaper of that day
  expect(short("2026-02-21")).toBe("8 Falgun 1432"); // Language Day
  expect(short("2026-12-16")).toBe("1 Poush 1433"); // Victory Day
  expect(short("2028-03-26")).toBe("12 Choitro 1434"); // after a February with 29 days
});

test("each metro station stands for ten marks", () => {
  expect([0, 9.9, 80, 145, 200].map((s) => stations[stationOf(s)].en)).toEqual(["Uttara North", "Uttara North", "Agargaon", "Bangladesh Secretariat", "Motijheel"]);
  expect(stationOf(-5)).toBe(0);
});

const shelf = { active: 0, wrong: 0, skipped: 0, almost: 0, mastered: 0, saved: 0 };
const shelves = { ...shelf, active: 25, mastery_target: 2, sets: {}, subjects: [{ ...shelf, id: 1, name: "Bangla", name_bn: "বাংলা", syllabus_marks: 30, active: 25, topics: [{ ...shelf, id: 7, subject_id: 1, name: "Grammar", name_bn: "ব্যাকরণ", active: 25, last_seen_at: null }] }] } as Shelves;
const modes = (["quick_run", "daily_practice", "full_mock", "vault_retry"] as const).map((mode) => ({ mode, pro_only: false }) as ModeStatus);
const overview = { recent: [{ mode: "daily_practice", submitted_at: "2026-12-28T02:00:00Z" }], subjects: null } as unknown as Overview;

test("today's work starts with mistakes and knows what is done", () => {
  const monday = missions(overview, shelves, modes, new Date("2026-12-28T06:00:00Z"));
  expect(monday.map((m) => [m.kind, m.done])).toEqual([["vault", false], ["practice", true], ["run", false]]);
  expect(monday[0]).toMatchObject({ topic_id: 7, count: 20 }); // at most one retry at a time
  // the exam at 08:00 on Monday does not count for Tuesday, which begins at midnight in Dhaka
  expect(missions(overview, shelves, modes, new Date("2026-12-28T18:30:00Z"))[1].done).toBe(false);
  expect(missions(overview, shelves, modes, new Date("2027-01-01T06:00:00Z"))[2].kind).toBe("mock"); // Friday
});

test("Free learners get only work that they may start", () => {
  const free = modes.map((m) => ({ ...m, pro_only: m.mode === "full_mock" || m.mode === "vault_retry" }));
  expect(missions(overview, shelves, free, new Date("2027-01-01T06:00:00Z")).map((m) => m.kind)).toEqual(["practice", "run"]);
});

test("Bangla sentences keep the same placeholders as the English ones", () => {
  const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const key of Object.keys(dictionaries.en) as (keyof typeof dictionaries.en)[]) expect([key, holes(dictionaries.bn[key])]).toEqual([key, holes(dictionaries.en[key])]);
});
