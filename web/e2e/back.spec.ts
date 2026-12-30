// The way back: our own Back button and the Back button of the phone, through the whole app.
import { expect, test, type Page } from "@playwright/test";
import { fill, newLearner } from "./helpers";

const back = (page: Page) => page.getByRole("button", { name: "Back", exact: true });
const card = (page: Page, name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name }) });

test("Back opens the page that was open before", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "More practice" })).toBeVisible();
  await expect(back(page)).toHaveCount(0); // home is the start
  await page.getByRole("link", { name: /^Past BCS question bank/ }).click();
  await page.getByRole("link", { name: /^46th BCS/ }).click();
  await page.getByRole("link", { name: "Study as flashcards" }).click();
  await expect(page).toHaveURL(/play\/cards\?from=past/);
  await back(page).click();
  await expect(page).toHaveURL(/\/past\/46$/); // where we came from, not the page of all exercises
  await back(page).click();
  await expect(page).toHaveURL(/\/past$/);
  await back(page).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("a page opened from a link leads up step by step", async ({ page }) => {
  await newLearner(page);
  for (const [from, ...steps] of [["/play/match", "/play", "/home"], ["/vault?set=saved", "/vault", "/home"], ["/past/topic/1", "/past", "/home"], ["/leaderboard", "/home"], ["/checkout?plan=pro_week", "/pricing", "/"]]) {
    const fresh = await page.context().newPage(); // a new tab has no page before
    await fresh.goto(from);
    for (const step of steps) {
      await back(fresh).click();
      await expect(fresh).toHaveURL(step); // the whole address
    }
    await fresh.close();
  }
});

test("a running exam asks before it is left, and goes on later", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await card(page, "Quick Commute Run").getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = page.url();
  await fill(page.getByRole("radio").nth(1));
  const ask = page.getByRole("dialog", { name: "Leave the exam?" });

  // the Back button of the phone
  await page.evaluate(() => history.back());
  await expect(ask).toBeVisible();
  await expect(page).toHaveURL(exam);
  await ask.getByRole("button", { name: "Continue exam" }).click();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();

  // twice in a hurry: still here
  await page.evaluate(() => {
    history.back();
    setTimeout(() => history.back(), 30);
  });
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(exam);
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  if (await ask.isVisible()) await ask.getByRole("button", { name: "Continue exam" }).click();

  // an open window closes first
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await page.keyboard.press("Tab"); // nothing is open now
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // our own button, and out
  await back(page).click();
  await ask.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await card(page, "Quick Commute Run").getByRole("link", { name: "Continue exam" }).click();
  await expect(page).toHaveURL(exam);
  await expect(page.getByRole("radio").nth(1)).toBeChecked();

  // after the exam, Back leads to the page before it and never into the finished exam
  await page.evaluate(() => scrollTo(0, 0));
  const questions = page.getByRole("button", { name: "Question list" });
  if (await questions.isVisible()) await questions.click();
  await page.getByRole("button", { name: "Submit exam" }).last().click();
  await page.getByRole("dialog", { name: "Submit this exam?" }).getByRole("button", { name: "Submit exam" }).click();
  await expect(page).toHaveURL(/\/result\//);
  await back(page).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(card(page, "Quick Commute Run").getByRole("button", { name: "Start" })).toBeVisible();
});

test("the phone's Back closes the list of questions and stays in the exam", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await card(page, "Daily Practice").getByRole("button", { name: "Start" }).click();
  const questions = page.getByRole("button", { name: "Question list" });
  await expect(page.getByRole("timer")).toBeVisible();
  test.skip(!(await questions.isVisible()), "a computer shows the list beside the question");
  await questions.click();
  await expect(page.getByRole("dialog", { name: "Question list" })).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/exam\//);
});

test("the mini exam asks only when there are answers to lose", async ({ page }) => {
  await page.goto("/");
  const begin = page.getByRole("link", { name: "Take the demo exam" }).first();
  await begin.click();
  await expect(page.getByRole("timer")).toBeVisible();
  await back(page).click();
  await expect(page).toHaveURL("/");
  await begin.click();
  await expect(page.getByRole("timer")).toBeVisible();
  await fill(page.getByRole("radio").first());
  await page.evaluate(() => history.back());
  const ask = page.getByRole("dialog", { name: "Leave the exam?" });
  await expect(ask).toContainText("you will lose your answers");
  await ask.getByRole("button", { name: "Close window" }).click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await back(page).click();
  await ask.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
});

test("a visitor who chooses a plan gets to the checkout, and Back goes one step at a time", async ({ page }) => {
  await page.goto("/pricing");
  const plan = page.getByRole("link", { name: "Choose plan" }).last();
  const address = await plan.getAttribute("href"); // "/checkout?plan=..."
  await plan.click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  await page.getByLabel("Name").fill("Nadia Test");
  await page.getByLabel("Email").fill(`e2e-back-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@bcs.test`);
  await page.getByLabel("Password").fill("practice-52-daily");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(new RegExp(`${address!.replace("?", "\\?")}$`)); // still the chosen plan
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Demo payment" })).toBeVisible();
  await back(page).click(); // from the payment to the order
  await expect(page.getByRole("button", { name: "Continue to payment" })).toBeVisible();
  await back(page).click(); // from the order to the plans, not to the login
  await expect(page).toHaveURL(/\/pricing$/);
});

test("an unknown address has a way back", async ({ page }) => {
  await page.goto("/pricing");
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await back(page).click();
  await expect(page).toHaveURL(/\/pricing$/);
});

test("an older browser without a list of open pages goes one step up", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "navigation", { value: undefined }));
  await newLearner(page);
  await page.goto("/play");
  await page.getByRole("link", { name: "Mixed cards" }).click();
  await expect(page).toHaveURL("/play/cards");
  await back(page).click();
  await expect(page).toHaveURL("/play");
  await back(page).click();
  await expect(page).toHaveURL("/home");
});
