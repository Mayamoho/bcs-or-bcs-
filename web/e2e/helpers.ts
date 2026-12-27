import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import type { Change, ExamView } from "../src/lib/types";

/** Password of the seeded demo accounts. The fallback is the local default of the seed command. */
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "Demo12345";

const random = () => Math.floor(Math.random() * 254) + 1;

/** Each test looks like another visitor, so the limits per address do not stop the suite. */
export const newAddress = () => ({ "X-Forwarded-For": `10.${random()}.${random()}.${random()}` });

/** Sends one API call with the cookies of the page and returns the answer. */
export async function call<T>(from: APIRequestContext, method: string, path: string, data?: unknown): Promise<T> {
  const response = await from.fetch(`/api/v1${path}`, { method, data, headers: newAddress() });
  expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
  return response.status() === 204 ? (undefined as T) : response.json();
}

/** Creates a learner with a new email and logs the page in. */
export async function newLearner(page: Page, { pro = false } = {}) {
  const email = `e2e-${Date.now()}-${random()}${random()}@bcs.test`;
  await call(page.request, "POST", "/auth/register", { name: "Nadia Test", email, password: "practice-52-daily", target_bcs: 52 });
  if (pro) {
    const payment = await call<{ id: string }>(page.request, "POST", "/checkout", { plan_code: "pro_week", method: "bkash", coupon_code: "", idempotency_key: email });
    await call(page.request, "POST", `/checkout/${payment.id}/complete`, { outcome: "succeeded" });
  }
  return email;
}

/** Logs the page in as one of the demo accounts. */
export async function loginAs(page: Page, email: string) {
  await call(page.request, "POST", "/auth/login", { email, password: demoPassword });
}

/** Starts an exam without the screen. Returns its ID and questions. */
export async function startExam(page: Page, mode: string) {
  const { id } = await call<{ id: string }>(page.request, "POST", "/attempts", { mode });
  return call<ExamView>(page.request, "GET", `/attempts/${id}`);
}

/** One answer the way the app sends it. */
export const answer = (position: number, selected_option: Change["selected_option"]): Change => ({ position, selected_option, is_marked: false, is_guess: false, client_seq: 1 });

/** Fills a bubble like a finger does: on the label, because the radio button itself is invisible. */
export const fill = (radio: Locator) => radio.locator("xpath=..").click();

/** Takes one whole exam without the screen: every answer is A. */
export async function finishExam(page: Page, mode = "quick_run") {
  const exam = await startExam(page, mode);
  await call(page.request, "POST", `/attempts/${exam.id}/submit`, { changes: exam.questions.map((q) => answer(q.position, "A")) });
  return exam.id;
}

/** Collects what a user would never see: errors in the browser console. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("Failed to load resource") && errors.push(m.text()));
  return errors;
}
