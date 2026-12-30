import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { ExamConfig } from "../src/lib/types";
import { call, fill, newAddress, watchErrors } from "./helpers";

// Everything a visitor can do without an account.

test.beforeEach(({ context }) => context.setExtraHTTPHeaders(newAddress()));

test("a visitor answers question after question on the first page", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const card = page.locator("section").first();
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    seen.add(await card.getByRole("heading", { level: 2 }).innerText());
    await card.getByRole("button").first().click(); // option A
    await expect(card.getByText(/Correct answer: \+1 mark|Wrong answer: −0.5 marks/)).toBeVisible();
    await expect(card.getByText("Simple explanation")).toBeVisible();
    if (i === 3) break;
    await card.getByRole("button", { name: "Next question" }).click();
  }
  expect(seen.size).toBe(4); // no question comes twice
  await expect(card.getByRole("status")).toContainText("Your score");
  await expect(card.getByRole("link", { name: "Save my score" })).toHaveAttribute("href", "/register");
  expect(errors).toEqual([]);
});

test("every visit starts with another question", async ({ page }) => {
  const first = new Set<string>();
  for (let i = 0; i < 5; i++) {
    await page.goto("/");
    first.add(await page.locator("section").first().getByRole("heading", { level: 2 }).innerText());
  }
  expect(first.size).toBeGreaterThan(1); // five times the same one of 50 is practically impossible
});

test("a visitor takes the mini exam without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Take the demo exam" }).first().click();
  await expect(page.getByRole("timer")).toHaveText(/0[45]:\d\d/);
  for (let i = 0; i < 9; i++) {
    await fill(page.getByRole("radio").nth(i % 4));
    await page.getByRole("button", { name: "Next" }).click();
  }
  await page.getByRole("button", { name: "Submit exam" }).click(); // the last question stays empty
  const ask = page.getByRole("dialog");
  await expect(ask).toContainText("Not answered: 1.");
  await ask.getByRole("button", { name: "Submit exam" }).click();
  await expect(page.getByText(/\d+ Correct, \d+ Wrong, 1 Skipped/)).toBeVisible();
  await expect(page.getByText("Simple explanation")).toHaveCount(10);
  await page.getByRole("button", { name: "Take another demo exam" }).click();
  await expect(page.getByRole("timer")).toHaveText(/0[45]:\d\d/); // a new exam runs
});

test("the mini exam ends by itself after five minutes", async ({ page }) => {
  await page.clock.install(); // a clock that the test can move
  await page.goto("/try");
  await expect(page.getByRole("timer")).toHaveText(/0[45]:\d\d/);
  await fill(page.getByRole("radio").first());
  await page.clock.runFor("05:01");
  await expect(page.getByText(/\d Correct, \d Wrong, 9 Skipped/)).toBeVisible();
});

test("the guess trainer shows when a guess pays off", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("−0.13 marks per guess on average")).toBeVisible();
  await page.getByRole("button", { name: "Cross out option A" }).click();
  await expect(page.getByText("0 marks per guess on average", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cross out option B" }).click();
  await expect(page.getByText("+0.25 marks per guess on average")).toBeVisible();
});

test("the walkthrough has its own page, and its chapters jump", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("video")).toHaveCount(0); // not on the first page any more
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Video" }).click();
  await expect(page).toHaveURL(/walkthrough$/);
  const film = page.getByLabel("App video guide");
  await page.getByRole("button", { name: /Admin/ }).click();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(80);
  for (const file of ["/walkthrough.mp4", "/walkthrough.jpg"]) expect((await page.request.head(file)).status()).toBe(200);
  // The test browser of the build server has no licence for this film format, so the length is checked where it can play.
  const plays = await film.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640028"'));
  if (plays) await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.duration)).toBeLessThan(120);
});

test("the first page and the plans show the free limits that the API really uses", async ({ page }) => {
  const rules = await call<ExamConfig[]>(page.request, "GET", "/exam-rules");
  const free = Object.fromEntries(rules.map((r) => [r.mode, r.free_daily_limit]));
  expect(free).toEqual({ quick_run: 3, full_mock: 1, daily_practice: 5, past_bcs: 5, model_test: 0, vault_retry: 0, custom: 3, challenge: 5 });
  await page.goto("/");
  const strip = page.locator("section").filter({ has: page.getByRole("heading", { name: "Free every day" }) });
  await expect(strip.getByRole("listitem")).toHaveText([/^3.*Quick Commute Run/, /^1.*Full Mock Exam/, /^5.*Daily Practice/, /^5.*Past BCS Practice/, /^3.*Custom Quiz/, /^5.*Challenge/]);
  await page.goto("/pricing");
  for (const [name, limit] of [["Quick Commute Run", 3], ["Full Mock Exam", 1], ["Daily Practice", 5], ["Past BCS Practice", 5], ["Custom Quiz", 3], ["Challenge", 5], ["Flashcards", 20], ["Quiz games", 5]]) await expect(page.getByRole("row", { name: `${name} ${limit} a day Unlimited` })).toBeVisible();
});

test("the features page lists everything, and each card opens its page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Features" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "All features" })).toBeVisible();
  const cards = page.getByRole("listitem");
  const count = Number((await page.getByText(/^\d+ features$/).textContent())!.split(" ")[0]);
  expect(await cards.count()).toBeGreaterThanOrEqual(count);
  for (const feature of ["Quick Commute Run", "Mistake Vault", "Leaderboard", "Streak and badges", "Topic-wise practice", "7-day study plan"]) await expect(page.getByRole("link", { name: new RegExp(`^${feature}`) }).first()).toBeVisible();
  await page.getByRole("link", { name: /^Demo exam/ }).click();
  await expect(page.getByRole("timer")).toBeVisible();
});

test("light and dark: follows the device, changes with one tap, and stays", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole("button", { name: "Light or dark mode" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(dark);
  await page.goto("/login"); // another page, loaded from the start
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});

for (const [lang, theme] of [["en", "dark"], ["bn", "light"]] as const)
  test(`the visitor pages are accessible and fit the screen (${lang}, ${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    for (const path of ["/", "/try", "/features", "/walkthrough"]) {
      await page.goto(path);
      await expect(page.getByRole(path === "/" ? "region" : "timer").or(page.getByRole("heading", { level: 1 })).first()).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
