import { expect, test } from "@playwright/test";
import { finishExam, newLearner, startExam } from "./helpers";

test("home prioritises an unfinished exam and links to recent results", async ({ page }) => {
  await newLearner(page);
  const result = await finishExam(page);
  const running = await startExam(page, "daily_practice");
  await page.goto("/home");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 2 }).first()).toHaveText("Daily Practice");
  await expect(main.getByRole("link", { name: "Continue exam" })).toHaveAttribute("href", `/exam/${running.id}`);
  await main.getByRole("link", { name: "See all results" }).click();
  await page.locator(`main a[href="/result/${result}"]`).click();
  await page.getByRole("link", { name: "Answers and explanations" }).click();
  await expect(page.locator("#review h2")).toBeInViewport();
});

test("the daily reading and its credit follow the language switch", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  const quote = page.locator("figure:has(blockquote)");
  await expect(quote.locator("figcaption")).toContainText(/[a-z]/i);
  await page.getByRole("button", { name: "বাংলা" }).click();
  await expect(quote.locator("blockquote")).toContainText(/[অ-হ]/);
  await expect(quote.locator("figcaption")).toContainText(/[অ-হ]/);
  await expect(page.getByRole("heading", { name: "সংক্ষিপ্ত পরীক্ষা" })).toBeVisible();
});
