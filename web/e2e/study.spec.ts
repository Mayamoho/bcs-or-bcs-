import { expect, test } from "@playwright/test";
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
  await expect(page.getByRole("heading", { name: "Your mistakes by topic" })).toBeVisible();
  // the first subject is open; other subjects open with a tap
  const card = page.locator("li li").filter({ hasText: topic.name }).first();
  await card.getByRole("button", { name: "See the questions" }).click();
  await expect(page.getByRole("heading", { name: `${topic.name}, ${shelves.subjects[0].name}` })).toBeVisible();
  await expect(page.getByText("Show the answer")).toHaveCount(Math.min(topic.active, 20));
  await page.getByText("Show the answer").first().click();
  await expect(page.getByText("Sources: check and read more").first()).toBeVisible();
  await page.goBack(); // the Back button of the phone leads to the shelves and not out of the vault
  await expect(page.getByRole("heading", { name: "Your mistakes by topic" })).toBeVisible();
  await page.goForward();
  // the retry holds only questions of this topic
  await page.getByRole("button", { name: `Retry ${Math.min(topic.active, 20)}`, exact: true }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(exam.questions).toHaveLength(Math.min(topic.active, 20));
  // a running retry is announced instead of a second start
  await page.goto("/vault");
  await expect(page.getByText("A vault retry is still running.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a question marked in the exam waits in the vault until the mark is removed", async ({ page }) => {
  await newLearner(page);
  const exam = await startExam(page, "daily_practice");
  await page.goto(`/exam/${exam.id}`);
  await page.getByRole("button", { name: "Mark for review" }).click();
  await expect(page.getByText("After the exam you find it in your vault")).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await call(page.request, "POST", `/attempts/${exam.id}/submit`, { changes: [] });
  await page.goto(`/result/${exam.id}`);
  await expect(page.getByText("You marked 1.")).toBeVisible();
  await page.getByRole("link", { name: "Open in the vault" }).first().click();
  await expect(page).toHaveURL(/set=saved/);
  await expect(page.getByText(exam.questions[0].body, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove mark" }).click();
  await expect(page.getByText("The question is then kept here")).toBeVisible();
});

test("the result shows where marks went and leads to the mistakes of one subject", async ({ page }) => {
  await newLearner(page, { pro: true });
  await page.goto(`/result/${await finishExam(page)}`);
  await expect(page.getByText(/Your wrong answers took away [\d.]+ marks/)).toBeVisible();
  await expect(page.getByText(/Most marks got away in/)).toBeVisible();
  const see = page.getByRole("button", { name: /^See \d+ mistakes?/ }).first();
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
  const link = page.locator("article").first().locator("a[target=_blank]").first();
  await expect(link).toHaveAttribute("href", /^https?:\/\//);
  await expect(link).toHaveAttribute("rel", /noopener/);
});

test("the target sliders show what a better subject is worth", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await page.goto("/progress");
  await expect(page.getByRole("heading", { name: "If the exam were today" })).toBeVisible();
  const slider = page.getByRole("slider", { name: /Bangla Language/ });
  await slider.fill("100");
  await expect(page.getByText(/[\d.]+ more than now/)).toBeVisible();
  await page.getByRole("button", { name: "Back to now" }).click();
  await expect(page.getByText(/more than now/)).toHaveCount(0);
  // the topic map tells what to do
  await page.getByRole("button", { name: /Weak|Getting there/ }).first().click();
  await expect(page.getByRole("button", { name: "Practise", exact: true })).toBeVisible();
});

test("the coach has work for today and a week that can be ticked off", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await page.goto("/coach");
  await expect(page.getByText("1 of 3 done").or(page.getByText("0 of 3 done"))).toBeVisible(); // on a Friday the run is a mock
  await page.getByRole("button", { name: "Write my plan" }).click();
  await page.getByRole("checkbox", { name: "Done" }).first().check();
  await page.reload(); // the plan and the tick stay on this device
  await expect(page.getByText("1 of 7 days done").first()).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done" }).first()).toBeChecked();
  await page.goto("/me");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bcs-plan")))).toEqual([]);
});

test.describe("without a chosen language", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("the app speaks Bangla first", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("পথে যেতে যেতেই বিসিএস প্রস্তুতি");
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
    await page.reload(); // the choice is remembered
    await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
  });
});
