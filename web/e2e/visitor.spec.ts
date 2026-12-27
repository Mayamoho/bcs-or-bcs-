import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { fill, newAddress, watchErrors } from "./helpers";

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
    await expect(card.getByText(/Right: \+1 mark|Wrong: −0.5 marks/)).toBeVisible();
    await expect(card.getByText("Explained simply")).toBeVisible();
    if (i === 3) break;
    await card.getByRole("button", { name: "Next question" }).click();
  }
  expect(seen.size).toBe(4); // no question comes twice
  await expect(card.getByRole("status")).toContainText("Your score");
  await expect(card.getByRole("link", { name: "Keep my score" })).toHaveAttribute("href", "/register");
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
  await page.getByRole("link", { name: "Try a mini exam" }).first().click();
  await expect(page.getByRole("timer")).toHaveText(/0[45]:\d\d/);
  for (let i = 0; i < 9; i++) {
    await fill(page.getByRole("radio").nth(i % 4));
    await page.getByRole("button", { name: "Next" }).click();
  }
  await page.getByRole("button", { name: "Submit exam" }).click(); // the last question stays empty
  const ask = page.getByRole("dialog");
  await expect(ask).toContainText("No answer: 1.");
  await ask.getByRole("button", { name: "Submit exam" }).click();
  await expect(page.getByText(/\d+ Correct, \d+ Wrong, 1 Skipped/)).toBeVisible();
  await expect(page.getByText("Explained simply")).toHaveCount(10);
  await page.getByRole("button", { name: "Ten other questions" }).click();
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

test("the walkthrough film is there and its chapters jump", async ({ page }) => {
  await page.goto("/#walkthrough");
  const film = page.getByLabel("Live walkthrough");
  await page.getByRole("button", { name: /Admin/ }).click();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(80);
  for (const file of ["/walkthrough.mp4", "/walkthrough.jpg"]) expect((await page.request.head(file)).status()).toBe(200);
  // The test browser of the build server has no licence for this film format, so the length is checked where it can play.
  const plays = await film.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640028"'));
  if (plays) await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.duration)).toBeLessThan(120);
});

for (const lang of ["en", "bn"])
  test(`the visitor pages are accessible and fit the screen (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    for (const path of ["/", "/try"]) {
      await page.goto(path);
      await expect(page.getByRole(path === "/" ? "region" : "timer").or(page.getByRole("heading", { level: 1 })).first()).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
