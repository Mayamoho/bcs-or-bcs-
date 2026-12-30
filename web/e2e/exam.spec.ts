// The heart of the app: take an exam, lose the connection, read the result.
import { expect, test, type Page } from "@playwright/test";
import type { ExamView } from "../src/lib/types";
import { call, fill, newLearner, startExam, watchErrors } from "./helpers";

const options = (page: Page) => page.getByRole("radiogroup").getByRole("radio");
const pick = (page: Page, i: number) => fill(options(page).nth(i));
const secondsLeft = async (page: Page) => {
  const [m, s] = (await page.getByRole("timer").innerText()).split(":").map(Number);
  return m * 60 + s;
};

test("a learner registers, takes a Quick Commute Run and reads the marked sheet", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/register");
  await page.getByLabel("Name").fill("Nadia Test");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@bcs.test`);
  await page.getByLabel("Password").fill("practice-52-daily");
  await page.route("**/auth/register", (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": `10.9.${Date.now() % 250}.${Math.floor(Math.random() * 250)}` } }));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Nadia$/ })).toBeVisible();

  // the first Start button belongs to the Quick Commute Run
  await page.getByRole("button", { name: "Start" }).first().click();
  await expect(page.getByText("/ 50")).toBeVisible();
  expect(await secondsLeft(page)).toBeGreaterThan(29 * 60);

  // answer three questions, change one answer, clear one, mark one
  await pick(page, 0);
  await pick(page, 2); // changed before submission
  await expect(options(page).nth(2)).toBeChecked();
  await expect(options(page).nth(0)).not.toBeChecked();
  await page.getByRole("button", { name: "Next" }).click();
  await pick(page, 1);
  await page.getByRole("button", { name: "Mark for review" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await pick(page, 3);
  await page.getByRole("button", { name: "Clear answer" }).click();
  await expect(options(page).nth(3)).not.toBeChecked();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(options(page).nth(1)).toBeChecked();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // a refresh keeps the answers and does not reset the clock
  const before = await secondsLeft(page);
  await page.reload();
  await expect(page.getByText("/ 50")).toBeVisible();
  const after = await secondsLeft(page);
  expect(after).toBeLessThanOrEqual(before);
  expect(before - after).toBeLessThan(30);
  await expect(options(page).nth(2)).toBeChecked();

  // the palette shows the state of every question
  const small = (page.viewportSize()?.width ?? 0) < 1024;
  if (small) await page.getByRole("button", { name: "Question list" }).click();
  await expect(page.getByRole("button", { name: /^1, answered/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^2, answered, marked/i })).toBeVisible();
  await page.getByRole("button", { name: /^50, unanswered/ }).click();
  await expect(page.getByText("50 / 50")).toBeVisible();

  // submitting asks first
  await page.getByRole("button", { name: "Submit exam" }).last().click();
  const dialog = page.getByRole("dialog", { name: "Submit this exam?" });
  await expect(dialog).toContainText("Not answered: 48. Marked for review: 1.");
  await dialog.getByRole("button", { name: "Continue exam" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Submit exam" }).last().click();
  await dialog.getByRole("button", { name: "Submit exam" }).click();

  // the marks on the page follow the rule: +1, −0.5, 0
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("Pass mark 50%")).toBeVisible();
  const count = async (name: string) => parseInt(await page.locator("dt").filter({ hasText: name }).first().innerText()); // "2 Correct"
  const [correct, wrong, skipped] = [await count("Correct"), await count("Wrong"), await count("Skipped")];
  expect(correct + wrong).toBe(2);
  expect(skipped).toBe(48);
  const score = Number((await page.locator("h1 span").first().innerText()).replace("−", "-"));
  expect(score).toBe(correct - wrong * 0.5);

  // every missed question waits in the vault, but retrying is part of Pro
  await page.getByRole("link", { name: "Mistake Vault", exact: true }).click();
  await expect(page.getByText(`0 of ${wrong + skipped} mastered`).first()).toBeVisible();
  await expect(page.getByText("With Pro you can retake them")).toBeVisible();
  expect(errors).toEqual([]);
});

test("answers survive a tunnel: they are kept on the phone and sent later", async ({ page, context }) => {
  await newLearner(page);
  const exam = await startExam(page, "quick_run");
  await page.goto(`/exam/${exam.id}`);
  await expect(page.getByText("/ 50")).toBeVisible();

  await context.setOffline(true);
  await pick(page, 1);
  await expect(page.getByText("Offline. Your answers are saved on this phone.")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click(); // the exam goes on without a connection
  await pick(page, 2);
  await expect(options(page).nth(2)).toBeChecked();

  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const { questions } = await call<ExamView>(page.request, "GET", `/attempts/${exam.id}`); // what the server knows
  expect(questions.slice(0, 3).map((q) => q.selected_option)).toEqual(["B", "C", null]);
});
