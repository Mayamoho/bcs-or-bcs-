// Plays whole exams against a pretend server, with lost connections and a running clock.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ExamRunner } from "./examRunner";
import type { Change } from "./types";

let online: boolean; // is there a network?
let over: boolean; // has the server closed the exam?
let saved: Record<number, Change>; // answers on the server
let requests: string[];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  localStorage.clear();
  [online, over, saved, requests] = [true, false, {}, []];
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    if (!online) throw new TypeError("network");
    requests.push(`${init.method} ${path.split("/").pop()}`);
    const { changes = [] } = JSON.parse((init.body as string) ?? "{}") as { changes?: Change[] };
    if (path.endsWith("/answers") && over) return json(409, { error: { code: "EXAM_OVER", message: "over" } });
    if (!over) for (const c of changes) if (c.client_seq > (saved[c.position]?.client_seq ?? 0)) saved[c.position] = c;
    if (path.endsWith("/submit")) over = true;
    if (init.method !== "GET") return json(200, {});
    return json(200, {
      status: over ? "submitted" : "in_progress",
      remaining_ms: 60_000,
      last_seq: Math.max(0, ...Object.values(saved).map((c) => c.client_seq)),
      questions: [1, 2, 3].map((position) => ({ position, selected_option: saved[position]?.selected_option ?? null, is_marked: false, is_guess: saved[position]?.is_guess ?? false })),
    });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Opens an exam like the page does. */
async function open(id = "e1") {
  const runner = new ExamRunner(id);
  await runner.load();
  return runner;
}

it("collects quick taps in one request and sends the last choice", async () => {
  const r = await open();
  r.change(1, { selected: "A" });
  r.change(1, { selected: "B" });
  r.change(2, { selected: "C", guess: true });
  expect(r.state.sync).toBe("saving");
  await vi.advanceTimersByTimeAsync(600);
  expect(requests.filter((x) => x === "PATCH answers")).toHaveLength(1);
  expect([saved[1].selected_option, saved[2].is_guess]).toEqual(["B", true]);
  expect(r.state.sync).toBe("saved");
  expect(localStorage.length).toBe(0);
});

it("keeps answers without a network, also over a refresh, and sends them later", async () => {
  const r = await open();
  online = false;
  r.change(1, { selected: "D" });
  await vi.advanceTimersByTimeAsync(5000);
  expect(r.state.sync).toBe("offline");
  r.stop(); // the learner refreshes the page in the tunnel

  const again = new ExamRunner("e1");
  void again.load();
  await vi.advanceTimersByTimeAsync(100);
  expect(again.state.phase).toBe("loading"); // still offline, keeps trying
  online = true;
  again.wake();
  await vi.advanceTimersByTimeAsync(600);
  expect(again.state.answers[1].selected).toBe("D");
  expect(saved[1].selected_option).toBe("D");
  expect(again.state.sync).toBe("saved");
});

it("submits by itself when the time is over, with the last answer included", async () => {
  const r = await open();
  await vi.advanceTimersByTimeAsync(59_900);
  r.change(3, { selected: "A" }); // 0.1 seconds before the end
  expect(r.state.phase).toBe("running");
  await vi.advanceTimersByTimeAsync(200);
  expect(r.state).toMatchObject({ phase: "done", timeUp: true });
  expect(saved[3].selected_option).toBe("A");
});

it("ignores changes of the phone's clock", async () => {
  const r = await open();
  vi.setSystemTime(Date.now() - 3_600_000); // someone sets the clock back one hour
  expect(r.left()).toBeLessThanOrEqual(60_000);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(r.state.phase).toBe("done");
});

it("retries a submit until the server confirms, and submits once for the learner", async () => {
  const r = await open();
  r.change(1, { selected: "A" });
  online = false;
  void r.submit();
  await vi.advanceTimersByTimeAsync(3000);
  expect(r.state).toMatchObject({ phase: "submitting", sync: "offline" });
  r.change(2, { selected: "B" }); // too late to change anything
  expect(r.state.answers[2].selected).toBeNull();
  online = true;
  r.wake();
  await vi.advanceTimersByTimeAsync(100);
  expect(r.state.phase).toBe("done");
  expect(Object.keys(saved)).toEqual(["1"]);
});

it("shows the result when the exam was ended elsewhere", async () => {
  const r = await open();
  over = true;
  r.change(1, { selected: "A" });
  await vi.advanceTimersByTimeAsync(600);
  expect(r.state.phase).toBe("done");
  expect((await open()).state.phase).toBe("done"); // opening an old exam link
});

it("clears the guess flag together with the answer", async () => {
  const r = await open();
  r.change(1, { selected: "A", guess: true });
  r.change(1, { selected: null });
  expect(r.state.answers[1]).toEqual({ selected: null, guess: false, marked: false });
});
