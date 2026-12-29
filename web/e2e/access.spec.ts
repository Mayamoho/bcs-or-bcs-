// Every page works with a keyboard and a screen reader, fits the screen, and shows no errors.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { call, finishExam, loginAs, newLearner, startExam, watchErrors } from "./helpers";

/** Opens each page and checks the WCAG 2.2 A and AA rules that a program can check. */
async function check(page: Page, paths: string[]) {
  const errors = watchErrors(page);
  const problems: string[] = [];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    problems.push(...violations.map((v) => `${path}: ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 160)).join(" | ")}`));
    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (tooWide > 0) problems.push(`${path}: ${tooWide}px wider than the screen`);
  }
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
}

// Each language is checked with one theme, so both languages and both themes are covered.
for (const [lang, theme] of [["en", "dark"], ["bn", "light"]] as const)
  test(`learner pages are accessible and fit the screen (${lang}, ${theme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((l) => localStorage.setItem("bcs-lang", l), lang);
    await check(page, ["/", "/login", "/register", "/pricing", "/faq"]);
    await newLearner(page, { pro: true });
    const result = await finishExam(page);
    const exam = await startExam(page, "quick_run");
    const { code } = await call<{ code: string }>(page.request, "POST", "/challenges", {});
    await check(page, ["/search", "/search?q=constitution", "/quiz", "/challenge", `/challenge/${code}`, `/c/${code}`, "/results"]);
    await check(page, ["/home", "/vault", "/progress", "/coach", "/past", "/play", "/play/cards", "/play/rapid", "/play/match", "/me", "/pricing", "/checkout?plan=pro_month", `/result/${result}`, `/exam/${exam.id}`]);
  });

for (const theme of ["light", "dark"] as const)
  test(`admin pages are accessible and fit the screen (${theme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: theme });
    await loginAs(page, "admin@bcs.test");
    await check(page, ["", "/questions", "/subjects", "/reports", "/users", "/results", "/subscriptions", "/rules", "/offers", "/audit"].map((p) => `/admin${p}`));
  });

test("an exam can be taken with the keyboard only", async ({ page }) => {
  await newLearner(page);
  const exam = await startExam(page, "quick_run");
  await page.goto(`/exam/${exam.id}`);
  const options = page.getByRole("radiogroup").getByRole("radio");
  await options.first().focus();
  await page.keyboard.press("Space");
  await expect(options.first()).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toBeChecked();
  await page.getByRole("button", { name: "Next" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("2 / 50")).toBeVisible();
});
