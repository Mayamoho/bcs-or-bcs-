// Runs one exam in the browser: clock, answers, saving, submitting.
// It is a plain class without React, so tests can play a whole exam, including lost connections.
import { api, ApiError } from "./api";
import { acknowledge, highestSeq, loadOutbox, mergeAnswers, nextSeq, retryDelay, saveOutbox, timeLeft, type Answer, type Outbox } from "./exam";
import type { ExamView } from "./types";

// Where the exam is right now. "missing" = no such exam, "loggedOut" = the login has ended.
export type Phase = "loading" | "running" | "submitting" | "done" | "missing" | "loggedOut";
export type ExamState = {
  phase: Phase;
  view: ExamView | null;
  answers: Record<number, Answer>;
  sync: "saved" | "saving" | "offline";
  timeUp: boolean; // the clock ended the exam, not the learner
};

/** Everything about one running exam. The page only draws what `state` says. */
export class ExamRunner {
  state: ExamState = { phase: "loading", view: null, answers: {}, sync: "saved", timeUp: false };
  private listeners = new Set<() => void>();
  private box: Outbox = {}; // answers the server has not confirmed yet
  private seq = 0; // number of the last change
  private deadline = Infinity; // on the clock of performance.now()
  private sending = false; // only one save request at a time
  private failures = 0; // failed requests in a row
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};

  constructor(private id: string) {}

  // --- connection to React ---
  // remembers who wants to hear about changes, and returns a way to stop listening
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  snapshot = () => this.state;
  // puts changes into a new state object and tells all listeners
  private set(change: Partial<ExamState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((l) => l());
  }

  /** Starts a named timer. A timer with the same name is replaced. */
  private later(name: string, ms: number, run: () => void) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(run, ms);
  }

  /** Stops all timers when the page closes. */
  stop() {
    Object.values(this.timers).forEach(clearTimeout);
  }

  /** Milliseconds left. performance.now() ignores changes of the phone's clock. */
  left = () => timeLeft(this.deadline, performance.now());

  /** Loads the exam. Called again when the phone wakes up, to correct the clock. */
  load = async () => {
    // nothing to load when the exam is being sent or is over
    if (this.state.phase !== "loading" && this.state.phase !== "running") return;
    try {
      const view = await api<ExamView>(`/attempts/${this.id}`);
      if (view.status !== "in_progress") return this.finish();
      this.deadline = performance.now() + view.remaining_ms; // the server decides how much time is left
      this.later("deadline", view.remaining_ms, () => this.submit(true));
      if (this.state.phase === "loading") {
        this.box = loadOutbox(this.id); // answers from before a refresh
        this.seq = highestSeq(view, this.box);
        this.set({ phase: "running", view, answers: mergeAnswers(view.questions, this.box) });
      }
      this.failures = 0;
      // sends answers that are still waiting from before
      void this.save();
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 401) return this.set({ phase: "loggedOut" });
      if (status === 404) return this.set({ phase: "missing" });
      if (this.state.phase === "loading") this.set({ sync: "offline" });
      this.later("load", retryDelay(++this.failures), this.load);
    }
  };

  /** Changes one answer. The screen changes at once, the server follows. */
  change(position: number, change: Partial<Answer>) {
    if (this.state.phase !== "running") return;
    const answer = { ...this.state.answers[position], ...change };
    if (!answer.selected) answer.guess = false; // an empty answer cannot be a guess
    this.seq = nextSeq(this.seq);
    this.box = { ...this.box, [position]: { position, selected_option: answer.selected, is_marked: answer.marked, is_guess: answer.guess, client_seq: this.seq } };
    saveOutbox(this.id, this.box); // safe on the phone before anything is sent
    this.set({ answers: { ...this.state.answers, [position]: answer }, sync: this.state.sync === "offline" ? "offline" : "saving" });
    if (this.failures === 0) this.later("save", 500, this.save); // several quick taps become one request
  }

  /** Sends all waiting answers. After a failure it tries again, less and less often. */
  save = async () => {
    if (this.sending || this.state.phase !== "running") return;
    const changes = Object.values(this.box);
    if (changes.length === 0) return this.set({ sync: "saved" });
    this.sending = true;
    try {
      await api(`/attempts/${this.id}/answers`, "PATCH", { changes });
      this.box = acknowledge(this.box, changes);
      saveOutbox(this.id, this.box);
      this.failures = 0;
      this.set({ sync: Object.keys(this.box).length ? "saving" : "saved" });
      if (Object.keys(this.box).length) this.later("save", 0, this.save); // edits made during the request
    } catch (e) {
      if (e instanceof ApiError && (e.code === "EXAM_OVER" || e.status === 404)) return this.finish();
      if (e instanceof ApiError && e.status === 401) return this.set({ phase: "loggedOut" });
      this.set({ sync: "offline" });
      this.later("save", retryDelay(++this.failures), this.save);
    } finally {
      this.sending = false;
    }
  };

  /** Ends the exam and sends the last answers with it. It keeps trying until the server confirms. */
  submit = async (timeUp = false) => {
    if (this.state.phase !== "running" && this.state.phase !== "submitting") return;
    clearTimeout(this.timers.deadline);
    if (this.state.phase === "running") this.failures = 0;
    this.set({ phase: "submitting", timeUp });
    try {
      await api(`/attempts/${this.id}/submit`, "POST", { changes: Object.values(this.box) });
      this.finish();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return this.finish();
      if (e instanceof ApiError && e.status === 401) return this.set({ phase: "loggedOut" });
      this.set({ sync: "offline" });
      this.later("submit", retryDelay(++this.failures), () => this.submit(timeUp));
    }
  };

  /** Tries at once instead of waiting, for example when the phone is online again. */
  wake = () => {
    this.failures = 0;
    if (this.state.phase === "submitting") void this.submit(this.state.timeUp);
    else void this.load();
  };

  /** The exam is over: forget the copy on the phone and show the result. */
  private finish() {
    this.stop();
    saveOutbox(this.id, {});
    this.set({ phase: "done" });
  }
}
