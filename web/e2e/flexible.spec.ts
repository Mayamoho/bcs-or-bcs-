import { expect, test } from "@playwright/test";
import type { ExamView, Subject } from "../src/lib/types";
import { call, finishExam, newLearner, startExam } from "./helpers";

test("untimed reading appears on the calendar without creating a score", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await page.getByRole("link", { name: /Study without a timer/ }).click();
  await page.getByRole("combobox", { name: "Subject", exact: true }).selectOption({ label: "General Science" });
  const topics = page.getByRole("combobox", { name: "Topics" });
  await expect(topics).toBeEnabled();
  await page.getByText("Subject reading and practice", { exact: true }).click();
  await expect(page.getByRole("link", { name: /Photosynthesis explained/ })).toHaveAttribute("href", /openstax.org.*photosynthesis/);
  await expect(page.getByRole("link", { name: /Solar system facts/ })).toHaveAttribute("rel", /noopener/);
  await expect(page).toHaveURL(/subject=/);
  await page.getByRole("article").first().getByRole("listitem").first().getByRole("button").click();
  await expect(page.getByText("Added to today’s study calendar")).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByRole("status").filter({ hasText: "1 untimed question" })).toBeVisible();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByRole("button", { name: "Next month" })).toBeEnabled();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("button", { name: "Next month" })).toBeDisabled();
});

test("a challenge can use a selected topic and a nonstandard length", async ({ page }) => {
  await newLearner(page);
  const subjects = await call<Subject[]>(page.request, "GET", "/subjects");
  const owner = subjects.find((x) => x.topics?.some((y) => y.questions >= 7))!;
  const topic = owner.topics.find((x) => x.questions >= 7)!;
  await page.goto("/challenge");
  await page.getByRole("combobox", { name: "Subject", exact: true }).selectOption(String(owner.id));
  await page.locator("summary").filter({ hasText: "Topics" }).click();
  await page.getByRole("checkbox", { name: topic.name, exact: true }).check();
  await page.getByRole("combobox", { name: "Number of questions" }).selectOption("7");
  await page.getByRole("button", { name: "Create a challenge" }).click();
  await expect(page.getByRole("main")).toContainText("7 questions");
  await expect(page.getByRole("main")).toContainText(topic.name);
  await page.getByRole("button", { name: "Start the exam" }).click();
  await expect(page.getByText("1 / 7", { exact: true })).toBeVisible();
});

test("retry length and pace apply to the actual vault exam", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await page.goto("/vault");
  await page.getByRole("combobox", { name: "Questions per retry" }).selectOption("7");
  await page.getByRole("combobox", { name: "Seconds per question" }).selectOption("90");
  await page.getByRole("button", { name: "Retry a mix of 7", exact: true }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(exam.questions).toHaveLength(7);
  expect(exam.remaining_ms).toBeGreaterThan(600000);
  expect(exam.remaining_ms).toBeLessThanOrEqual(630000);
});

test("the submission dialog takes you back to the first blank", async ({ page }) => {
  await newLearner(page);
  const exam = await startExam(page, "daily_practice");
  await page.goto(`/exam/${exam.id}`);
  if ((page.viewportSize()?.width ?? 0) < 1024) await page.getByRole("button", { name: "Question list" }).click();
  await page.getByRole("button", { name: /^10, unanswered/ }).click();
  await page.getByRole("button", { name: "Submit exam" }).first().click();
  await page.getByRole("button", { name: "Go to an unanswered question" }).click();
  await expect(page.getByText("1 / 10", { exact: true })).toBeVisible();
});

test("public Bangla notes work without the API and link to exact topic practice", async ({ page }) => {
  await page.route("**/api/v1/**", route => route.abort());
  await page.goto("/study");
  await page.getByRole("combobox", { name: "Subject" }).selectOption("Mathematical Reasoning");
  await page.getByRole("combobox", { name: "Topic" }).selectOption("Geometry");
  await expect(page.getByRole("heading", { name: "ত্রিভুজের কোণ" })).toBeVisible();
  await page.locator("summary").click();
  await expect(page.getByText("৯০ − ৩৫ = ৫৫ ডিগ্রি।")).toBeVisible();
  const pdf = await page.getByRole("link", { name: /Bangla notes · page/ }).getAttribute("href");
  expect(pdf).toBe("/study/math.pdf#page=4");
  expect((await (await page.request.get(pdf!)).body()).subarray(0, 4).toString()).toBe("%PDF");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.unroute("**/api/v1/**");
  await newLearner(page);
  await page.getByRole("link", { name: "Practise this topic" }).click();
  await expect(page.getByRole("heading", { name: "ত্রিভুজের কোণ" })).toBeVisible();
  const first = page.getByRole("article").first();
  await expect(first).toContainText("Geometry");
  await first.getByRole("listitem").first().getByRole("button").click();
  await expect(first.locator('a[href="/study/math.pdf#page=4"]')).toBeVisible();
});
