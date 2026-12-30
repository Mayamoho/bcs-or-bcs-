// The question bank by exam and by topic, the 200-question model test, streak and leaderboard.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Board, Card, ExamView, List, PastBank, Streak } from "../src/lib/types";
import { answer, call, newLearner, startExam, watchErrors } from "./helpers";

/** Hands in an exam with the given number of right answers; all others stay empty. The answers come
    from the reading pages, so this works for past BCS questions only. */
async function takePast(page: Page, right: number) {
  const answers = new Map<number, Card["correct_option"]>();
  for (let n = 1; answers.size === 0 || n <= 9; n++) for (const q of (await call<List<Card>>(page.request, "GET", `/study?size=100&page=${n}`)).items) answers.set(q.question_id, q.correct_option);
  const exam = await startExam(page, "past_bcs");
  await call(page.request, "POST", `/attempts/${exam.id}/submit`, { changes: exam.questions.slice(0, right).map((q) => answer(q.position, answers.get(q.id)!)) });
}

test("one past exam: a timed set, the progress, and reading with answers", async ({ page }) => {
  const errors = watchErrors(page);
  await newLearner(page);
  const bank = await call<PastBank>(page.request, "GET", "/question-bank");
  const total = bank.papers.find((p) => p.bcs_no === 46)!.questions;
  await page.goto("/home");
  await page.getByRole("link", { name: /^Past BCS question bank/ }).click();
  await expect(page.getByText(/^\d+ MCQs on facts asked in the 27th to the 50th BCS/)).toBeVisible();
  await page.getByRole("link", { name: /^46th BCS/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "46th BCS" })).toBeVisible();
  await expect(page.getByText(`0 of ${total} answered correctly`)).toBeVisible();
  await expect(page.getByText("5 left today")).toBeVisible();
  await page.getByRole("button", { name: "20-question exam", exact: true }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByText("/ 20")).toBeVisible();
  await expect(page.getByText("46th BCS")).toBeVisible(); // the tag of the question
  const id = page.url().split("/").pop()!;
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${id}`);
  expect(new Set(exam.questions.map((q) => q.bcs_no))).toEqual(new Set([46]));

  await page.goto("/past/46"); // a running set comes first, and its questions cannot be read now
  await expect(page.getByRole("link", { name: "Continue exam" })).toBeVisible();
  for (const q of exam.questions.slice(0, 5)) await expect(page.getByText(q.body, { exact: true })).toHaveCount(0);
  await call(page.request, "POST", `/attempts/${id}/submit`, { changes: exam.questions.map((q) => answer(q.position, "A")) });

  await page.goto("/past/46");
  await expect(page.getByText(`0 of ${total} answered correctly`)).toHaveCount(0);
  await expect(page.getByText("4 left today")).toBeVisible();
  // reading: a tap shows the answer with its explanation
  const first = page.getByRole("article").first();
  const options = first.getByRole("listitem").getByRole("button");
  await options.first().click();
  await expect(first.getByText(/^(Correct!|Wrong\. The correct answer is [A-D]\.)$/)).toBeVisible();
  await expect(options.nth(1)).toBeDisabled();
  await page.getByRole("button", { name: "Show all answers" }).click();
  await expect(page.getByText("Real-life example:")).toHaveCount(10);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 / ")).toBeVisible();
  await expect(page.getByRole("article").first()).toContainText(/^11\./);
  await page.getByRole("link", { name: "Study as flashcards" }).click();
  await expect(page.getByRole("heading", { name: /^Flashcards 46th BCS/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("one topic holds the questions of all exams", async ({ page }) => {
  await newLearner(page);
  await page.goto("/past");
  await page.getByRole("button", { name: "By topic" }).click();
  await page.getByRole("link", { name: /^Constitution/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Constitution" })).toBeVisible();
  await expect(page.getByText("Bangladesh Affairs").first()).toBeVisible();
  await page.getByRole("button", { name: /^\d+-question exam$/ }).first().click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(new Set(exam.questions.map((q) => q.subject))).toEqual(new Set(["Bangladesh Affairs"]));
  expect(new Set(exam.questions.map((q) => q.bcs_no)).size).toBeGreaterThan(3);
});

test("a whole exam in one sitting, and an address without an exam", async ({ page }) => {
  await newLearner(page);
  await page.goto("/past/37");
  const all = page.getByRole("button", { name: /^Full exam: \d+ questions$/ });
  const count = (await all.textContent())!.match(/\d+/)![0];
  await all.click();
  await expect(page.getByText(`/ ${count}`)).toBeVisible();
  await page.goto("/past/12");
  await expect(page.getByText("There are no questions here right now.")).toBeVisible();
});

test("the model test is part of Pro and has 200 questions in two hours", async ({ page }) => {
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "BCS 200 Model Test" }) });
  await newLearner(page);
  await page.goto("/home");
  await expect(panel.getByRole("link", { name: /^Pro feature/ })).toBeVisible();
  await newLearner(page, { pro: true });
  await page.goto("/home");
  await panel.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("/ 200")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(2:00:00|1:59:\d\d|1[12]\d:\d\d)$/);
  if ((page.viewportSize()?.width ?? 0) < 1024) await page.getByRole("button", { name: "Question list" }).click();
  await page.getByRole("button", { name: /^200, unanswered/ }).click();
  await expect(page.getByText("200 / 200")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("the streak starts with the first set of the day", async ({ page }) => {
  await newLearner(page);
  await page.goto("/streak");
  await expect(page.getByText("Start with a short practice session.")).toBeVisible();
  await expect(page.getByText("Next badge in 3 days")).toBeVisible();
  await takePast(page, 5);
  await page.reload();
  await expect(page.getByText("You’ve practised today. Keep it going tomorrow.")).toBeVisible();
  const streak = await call<Streak>(page.request, "GET", "/streak");
  expect([streak.current, streak.longest, streak.today]).toEqual([1, 1, true]);
  await expect(page.getByRole("listitem", { name: /: practised$/ })).toHaveCount(1);
  await expect(page.getByText("Next badge in 2 days")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
});

test("the leaderboard shows my place, and I can leave it", async ({ page }) => {
  await newLearner(page);
  await page.goto("/leaderboard");
  await expect(page.getByText("You have no points yet.")).toBeVisible();
  await takePast(page, 12);
  await expect.poll(async () => (await call<Board>(page.request, "GET", "/leaderboard")).me?.points, { timeout: 70_000, intervals: [5000] }).toBe(12); // the list is counted once a minute
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Your rank: \d+$/ })).toBeVisible();
  await expect(page.getByText("12 points, 12 of 12 correct")).toBeVisible();
  await expect(page.getByText("Nadia Test")).toHaveCount(0); // never a full name
  await page.getByRole("button", { name: "Last week" }).click();
  await expect(page.getByText("You have no points yet.")).toBeVisible();
  await page.getByRole("button", { name: "Hide me from the leaderboard" }).click();
  await expect(page.getByText("You are hidden from the leaderboard. Others cannot see your points.")).toBeVisible();
  await page.getByRole("button", { name: "Show me on the leaderboard" }).click();
  await expect(page.getByRole("button", { name: "Hide me from the leaderboard" })).toBeVisible();
});
test.describe.configure({ timeout: 120_000 });

for (const [lang, theme] of [["en", "light"], ["bn", "dark"]] as const)
  test(`the new pages are accessible (${lang}, ${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    await newLearner(page);
    await takePast(page, 8);
    for (const path of ["/home", "/past", "/past/45", "/past/topic/1", "/streak", "/leaderboard", "/more", "/play"]) {
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeAttached();
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path}: ${v.id} ${v.nodes[0].target} ${v.nodes[0].failureSummary?.slice(0, 160)}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
