import { describe, expect, it } from "vitest";
import { acknowledge, clock, countAnswers, highestSeq, loadOutbox, mergeAnswers, nextSeq, retryDelay, saveOutbox, timeLeft } from "./exam";
import type { Change, ExamQuestion, ExamView } from "./types";

const change = (position: number, client_seq: number, selected_option: Change["selected_option"] = "A"): Change => ({ position, client_seq, selected_option, is_marked: false, is_guess: false });
const question = (position: number, selected_option: ExamQuestion["selected_option"] = null) => ({ position, selected_option, is_marked: false, is_guess: false }) as ExamQuestion;

describe("clock", () => {
  it.each([
    [3_600_000, "1:00:00"],
    [1_800_000, "30:00"],
    [1_450_000, "24:10"],
    [59_001, "01:00"], // rounds up: never shows zero while time is left
    [1, "00:01"],
    [0, "00:00"],
  ])("%d ms is %s", (ms, text) => expect(clock(ms)).toBe(text));
  it("never goes below zero", () => expect(timeLeft(1000, 5000)).toBe(0));
});

describe("outbox", () => {
  it("survives a page refresh", () => {
    saveOutbox("a", { 3: change(3, 10) });
    expect(loadOutbox("a")).toEqual({ 3: change(3, 10) });
    expect(loadOutbox("b")).toEqual({}); // another exam has its own box
    saveOutbox("a", {});
    expect(localStorage.length).toBe(0); // nothing is left behind
  });
  it("ignores broken data", () => {
    localStorage.setItem("bcs-outbox-x", "{oops");
    expect(loadOutbox("x")).toEqual({});
  });
  it("keeps an edit that was made while the older one was being sent", () => {
    const sent = change(1, 10);
    expect(acknowledge({ 1: change(1, 20, "B"), 2: change(2, 5) }, [sent, change(2, 5)])).toEqual({ 1: change(1, 20, "B") });
  });
  it("numbers changes upwards even if the phone's clock goes back", () => {
    expect(nextSeq(5000, 9000)).toBe(9000);
    expect(nextSeq(9000, 4000)).toBe(9001);
    expect(highestSeq({ last_seq: 7 } as ExamView, { 1: change(1, 12) })).toBe(12);
  });
  it("prefers unsent answers over the ones on the server", () => {
    const answers = mergeAnswers([question(1, "A"), question(2, "C")], { 1: change(1, 9, "D") });
    expect(answers[1].selected).toBe("D");
    expect(answers[2].selected).toBe("C");
    expect(countAnswers(mergeAnswers([question(1, "A"), question(2)], {}))).toEqual({ answered: 1, left: 1, marked: 0 });
  });
  it("waits longer after each failure, but never too long", () => expect([1, 2, 3, 9].map(retryDelay)).toEqual([2000, 4000, 8000, 15000]));
});
