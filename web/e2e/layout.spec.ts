// No text may lie on another text, leave its box or leave the screen: on narrow phones, on
// tablets and on computers, in both languages.
import { expect, test, type Page } from "@playwright/test";
import { call, finishExam, newLearner, startExam } from "./helpers";
import { layoutProblems } from "./layout";

const widths = [320, 390, 480, 640, 768, 1024, 1180, 1440];

/** Looks at one page in all widths. */
async function look(page: Page, name: string) {
  const out: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80); // time for one drawing
    out.push(...(await layoutProblems(page)).map((x) => `${name} at ${width}px: ${x}`));
  }
  return out;
}

/** Opens a page with everything unfolded. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
}

test.describe.configure({ timeout: 180_000 });

for (const lang of ["en", "bn"] as const) {
  const word = (en: string, bn: string) => (lang === "en" ? en : bn);
  test(`no text lies on another one: reading pages (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    const problems: string[] = [];
    for (const path of ["/", "/features", "/walkthrough", "/pricing", "/faq", "/register"]) {
      await open(page, path);
      problems.push(...(await look(page, path)));
    }
    await newLearner(page, { pro: true });
    const result = await finishExam(page);
    for (const path of ["/home", "/vault", "/progress", `/result/${result}`]) {
      await open(page, path);
      problems.push(...(await look(page, path.slice(0, 10))));
    }
    expect(problems).toEqual([]);
  });

  test(`no text lies on another one: pages to use (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    const problems: string[] = [];
    await newLearner(page, { pro: true });
    await finishExam(page);
    const exam = await startExam(page, "past_bcs");
    for (const path of ["/past", "/past/46", "/search?q=1971", "/quiz", "/challenge", "/results", "/leaderboard", "/streak", "/more", "/play", "/me", `/exam/${exam.id}`]) {
      await open(page, path);
      problems.push(...(await look(page, path.slice(0, 10))));
    }
    // a challenge before and after the own exam, and the invitation
    const { code } = await call<{ code: string }>(page.request, "POST", "/challenges", {});
    await call(page.request, "POST", `/challenges/${code}/start`);
    for (const path of [`/c/${code}`, `/challenge/${code}`]) {
      await open(page, path);
      problems.push(...(await look(page, path.slice(0, 10))));
    }
    // the answer sheet with bubbles
    await open(page, `/exam/${exam.id}`);
    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByRole("button", { name: word("All questions", "সব প্রশ্ন") }).click();
    await page.getByRole("button", { name: word("Answer sheet", "উত্তরপত্র") }).last().click();
    problems.push(...(await look(page, "sheet")));
    // pages that show more after a tap
    await open(page, "/coach");
    await page.getByRole("button", { name: word("Write my plan", "আমার পরিকল্পনা লিখুন") }).click();
    await expect(page.getByRole("checkbox").first()).toBeVisible();
    await page.getByRole("button", { name: word("What should I do today?", "আজ আমি কী করব?") }).click();
    await expect(page.getByRole("listitem").filter({ hasText: word("What should I do today?", "আজ আমি কী করব?") })).toBeVisible();
    problems.push(...(await look(page, "/coach")));
    await open(page, "/play/cards");
    await page.keyboard.press("Space");
    problems.push(...(await look(page, "/play/cards")));
    for (const game of ["/play/rapid", "/play/match"]) {
      await open(page, game);
      await page.getByRole("button", { name: word("Start the clock", "ঘড়ি চালু করুন") }).click();
      await expect(page.getByRole("timer")).toBeVisible();
      problems.push(...(await look(page, game)));
    }
    expect(problems).toEqual([]);
  });
}
