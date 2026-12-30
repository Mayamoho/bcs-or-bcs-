// Tests that change rules all learners share. They run alone, after the other tests.
import { expect, test } from "@playwright/test";
import { call, fill, loginAs, newLearner, startExam } from "./helpers";

test("the exam submits itself when the time is over", async ({ page, browser }) => {
  const admin = await browser.newPage();
  await loginAs(admin, "admin@bcs.test");
  const rules = await call<{ mode: string; duration_seconds: number }[]>(admin.request, "GET", "/admin/exam-configs");
  const { mode, ...rule } = rules.find((r) => r.mode === "daily_practice")!;
  const set = (seconds: number) => call(admin.request, "PUT", `/admin/exam-configs/${mode}`, { ...rule, duration_seconds: seconds });
  let id = "";
  try {
    await set(60); // the shortest time the admin may choose
    await newLearner(page);
    id = (await startExam(page, "daily_practice")).id;
  } finally {
    await set(rule.duration_seconds); // a running exam keeps the rule it started with
    await admin.close();
  }
  test.setTimeout(120_000);
  await page.goto(`/exam/${id}`);
  await fill(page.getByRole("radiogroup").getByRole("radio").first());
  await expect(page).toHaveURL(/\/result\//, { timeout: 80_000 });
  await expect(page.getByText("The time ran out, so this exam was submitted automatically.")).toBeVisible();
});

test("a changed rule applies to the next exam", async ({ page, browser }) => {
  await loginAs(page, "admin@bcs.test");
  type Rule = { mode: string; question_count: number };
  const { mode, ...old } = (await call<Rule[]>(page.request, "GET", "/admin/exam-configs")).find((r) => r.mode === "vault_retry")!;
  await page.goto("/admin/rules");
  const form = page.locator("form").filter({ has: page.locator('input[value="Mistake Vault"]') });
  try {
    await form.getByLabel("Questions").fill("7");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByText("Saved")).toBeVisible();
    const learner = await browser.newPage();
    await newLearner(learner);
    const modes = await call<Rule[]>(learner.request, "GET", "/exams");
    await learner.close();
    expect(modes.find((m) => m.mode === mode)?.question_count).toBe(7);
  } finally {
    await call(page.request, "PUT", `/admin/exam-configs/${mode}`, old); // also after a failure
  }
});
