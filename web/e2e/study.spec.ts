import { expect, test } from "@playwright/test";
import { inputDay } from "../src/lib/dates";
import type { ExamView, Shelves } from "../src/lib/types";
import { call, finishExam, newLearner, startExam, watchErrors } from "./helpers";

// Vault by topic, marked questions, sources, the richer result, progress and coach.

test("the vault is sorted by topic, and one topic can be retried", async ({ page }) => {
  const errors = watchErrors(page);
  await newLearner(page, { pro: true });
  await finishExam(page);
  const shelves = await call<Shelves>(page.request, "GET", "/vault/shelves");
  const topic = shelves.subjects[0].topics[0];
  await page.goto("/vault");
  await expect(page.getByRole("heading", { name: "Your mistakes by subject and topic" })).toBeVisible();
  // the first subject is open; other subjects open with a tap
  const card = page.locator("li li").filter({ hasText: topic.name }).first();
  await card.getByRole("button", { name: "See the questions" }).click();
  await expect(page.getByRole("heading", { name: `${topic.name}, ${shelves.subjects[0].name}` })).toBeVisible();
  await expect(page.getByText("Show the answer")).toHaveCount(Math.min(topic.active, 20));
  await page.getByText("Show the answer").first().click();
  await expect(page.getByText("Bangla notes for this topic").first()).toBeVisible();
  await page.goBack(); // the Back button of the phone leads to the shelves and not out of the vault
  await expect(page.getByRole("heading", { name: "Your mistakes by subject and topic" })).toBeVisible();
  await page.goForward();
  // the retry holds only questions of this topic
  await page.getByRole("button", { name: `Retry ${Math.min(topic.active, 20)}`, exact: true }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(exam.questions).toHaveLength(Math.min(topic.active, 20));
  // a running retry is announced instead of a second start
  await page.goto("/vault");
  await expect(page.getByText("You have a Mistake Vault exam in progress.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a question marked in the exam waits in the vault until the mark is removed", async ({ page }) => {
  await newLearner(page);
  const exam = await startExam(page, "daily_practice");
  await page.goto(`/exam/${exam.id}`);
  await page.getByRole("button", { name: "Mark for review" }).click();
  await expect(page.getByText("After the exam you will find it in your Mistake Vault")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await call(page.request, "POST", `/attempts/${exam.id}/submit`, { changes: [] });
  await page.goto(`/result/${exam.id}`);
  await expect(page.getByText("Marked for review: 1 question.")).toBeVisible();
  await page.getByRole("link", { name: "Open in Mistake Vault" }).first().click();
  await expect(page).toHaveURL(/set=saved/);
  await expect(page.getByText(exam.questions[0].body, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove from list" }).click();
  await expect(page.getByText("You have not saved any question yet.")).toBeVisible();
});

test("the result shows where marks went and leads to the mistakes of one subject", async ({ page }) => {
  await newLearner(page, { pro: true });
  await page.goto(`/result/${await finishExam(page)}`);
  await expect(page.getByText(/You lost [\d.]+ marks? for wrong answers/)).toBeVisible();
  await expect(page.getByText(/You lost the most marks in/)).toBeVisible();
  const see = page.getByRole("button", { name: /^See mistakes: \d+/ }).first();
  const count = Number((await see.innerText()).match(/\d+/)![0]);
  await see.click();
  await expect(page.locator("#review article")).toHaveCount(count);
  // a tap on a subject opens its topics
  await page.getByRole("button", { name: "Syllabus order" }).click();
  const closed = page.getByRole("button", { expanded: false }).first();
  await closed.click();
  await expect(page.getByRole("list", { name: "Topics in this subject" })).toBeVisible();
});

test("an explanation carries links that open in a new tab", async ({ page }) => {
  await newLearner(page, { pro: true });
  await page.goto(`/result/${await finishExam(page)}`);
  await page.getByRole("button", { name: "Explain simply with AI" }).first().click();
  const article = page.locator("article").first();
  await article.locator("summary").filter({ hasText: "References and further reading" }).click();
  const link = article.locator("a[target=_blank]").first();
  await expect(article.locator("a[href*='?search=']")).toHaveCount(0);
  await expect(link).toHaveAttribute("href", /^(https?:\/\/|\/study\/[a-z]+\.pdf#page=\d+$)/);
  await expect(article.locator('a[href^="/study/"]')).toHaveCount(1);
  await expect(link).toHaveAttribute("rel", /noopener/);
});

test("the progress page explains all 200 marks and the way to a target", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await finishExam(page, "full_mock"); // enough answers to tell which topics are weak
  await page.goto("/progress");
  await expect(page.getByRole("heading", { name: "Your 200 marks by subject" })).toBeVisible();
  // what you get, what you lose and what is unknown give 200, and so do the squares
  const text = (await page.getByText(/^If you took the real exam today/).textContent())!;
  const numbers = [...text.replace("out of 200", "").matchAll(/\d+/g)].map((m) => Number(m[0]));
  expect(numbers.reduce((x, y) => x + y, 0)).toBe(200);
  const rows = await page.getByRole("img", { name: /^Score: \d+, Loss: \d+$/ }).evaluateAll((list) => list.map((x) => x.getAttribute("aria-label")!.match(/\d+/g)!.map(Number)));
  expect(rows.reduce((sum, [get]) => sum + get, 0)).toBe(numbers[0]);
  expect(rows.reduce((sum, [, lose]) => sum + lose, 0)).toBe(numbers[1]);

  // a higher target needs a longer way
  const plan = page.locator("section").filter({ has: page.getByRole("heading", { name: "How to reach your target" }) });
  await plan.getByRole("slider", { name: /Target marks/ }).fill("140");
  const total = async () => Number((await plan.getByText(/^This would give you about/).textContent())!.match(/about (\d+)/)![1]);
  expect(await total()).toBeGreaterThanOrEqual(140);
  const before = await total();
  await plan.getByRole("button", { name: /: one fewer correct$/ }).first().click();
  expect(await total()).toBeLessThan(before);
  await plan.getByRole("button", { name: "Save target" }).click();
  await expect(page.getByText("AI Coach will now plan for 140 marks.")).toBeVisible();
  await page.reload(); // the target is saved in the account, and the metro line shows it
  await expect(page.getByText("Bangladesh Secretariat, 140")).toBeVisible();

  // the topics tell what to study first
  await expect(page.getByRole("heading", { name: /^Study first/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Which topics to study first" })).toBeVisible();
});

test("the coach plans with the goal and has steps for each day", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await page.goto("/coach");
  await expect(page.getByText(/^[01] of 4 completed$/)).toBeVisible(); // on a Friday the run is a mock
  // the goal: 70 days, 45 minutes, 130 marks
  await page.getByLabel("Exam date").fill(inputDay(new Date(Date.now() + 70 * 86_400_000).toISOString()));
  await page.getByLabel("Daily study time (minutes)").fill("45");
  await page.getByLabel("Target marks").fill("130");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("70 days left")).toBeVisible();
  await expect(page.getByRole("link", { name: /preliminary syllabus/ })).toHaveAttribute("href", /office-bpsc.*[.]pdf$/);

  await page.getByRole("button", { name: "Create my study plan" }).click();
  await expect(page.getByRole("heading", { name: "Analysis of your preparation" })).toBeVisible();
  await expect(page.getByText(/your target is 130, and 70 days are left/)).toBeVisible();
  const day = page.getByRole("button", { expanded: true });
  await expect(day).toContainText("45 minutes");
  await expect(page.getByRole("link", { name: "Open flashcards" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Done" }).first().check();
  await page.reload(); // the plan and the tick stay on this device
  await expect(page.getByText("1 of 7 days completed").first()).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done" }).first()).toBeChecked();

  // a plan that an older release has saved must not break the page
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("bcs-plan"))!;
    const plan = JSON.parse(localStorage.getItem(key)!);
    plan.answer.content.daily_plan = plan.answer.content.daily_plan.map(({ day, focus, task }: { day: number; focus: string; task: string }) => ({ day, focus, task, mode: "quick_run" }));
    localStorage.setItem(key, JSON.stringify(plan));
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "Create my study plan" })).toBeVisible();

  await page.goto("/me");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bcs-plan")))).toEqual([]);
});

test("the coach answers questions with the learner's own numbers", async ({ page }) => {
  await newLearner(page, { pro: true });
  await page.goto("/coach");
  await page.getByRole("button", { name: "How can I answer faster?" }).click();
  await expect(page.getByText("Answer at least 10 questions first")).toBeVisible();
  await finishExam(page);
  await page.getByRole("button", { name: "How can I answer faster?" }).click();
  await expect(page.getByRole("button", { name: "Start: Quick Commute Run" })).toBeVisible();
  await page.getByLabel("Your question").fill("I always forget dates. Help!");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("link", { name: "Open flashcards" })).toBeVisible();
  await expect(page.getByText("I always forget dates. Help!")).toBeVisible();
  await expect(page.getByLabel("Your question")).toHaveValue("");
});

test.describe("without a chosen language", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("the app speaks Bangla first", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("বিসিএস প্রিলির প্রস্তুতি");
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
    await page.reload(); // the choice is remembered
    await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
  });
});
