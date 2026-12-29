// What Free leaves out, how a learner becomes Pro, and what Pro opens.
import { expect, test } from "@playwright/test";
import type { ExamView, Result, VaultPage } from "../src/lib/types";
import { answer, call, finishExam, newLearner } from "./helpers";

test("a failed payment changes nothing, a successful one opens Pro at once", async ({ page }) => {
  await newLearner(page);
  await finishExam(page, "full_mock"); // the one that is free today
  await page.goto("/home");
  const mock = page.locator("section").filter({ has: page.getByRole("heading", { name: "Full Mock", exact: false }) }).last();
  await expect(mock.getByText("Used up for today.")).toBeVisible();
  await mock.getByRole("link", { name: "See Pro plans" }).click();
  await page.getByRole("link", { name: "Choose" }).first().click();
  await expect(page.getByText("This is a test checkout.")).toBeVisible();

  await page.getByLabel("Partner code (optional)").fill("NOSUCHCODE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByLabel("Partner code (optional)")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Go to payment" })).toBeDisabled();
  await page.getByLabel("Partner code (optional)").fill("COACH20");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("−৳")).toBeVisible();

  await page.getByRole("button", { name: "Go to payment" }).click();
  await page.getByRole("button", { name: "Let it fail" }).click();
  await expect(page.getByRole("heading", { name: "The payment did not go through" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Go to payment" }).click();
  await page.getByRole("button", { name: /^Pay \d+ taka$/ }).click();
  await expect(page.getByRole("heading", { name: "You are Pro" })).toBeVisible();
  await page.getByRole("link", { name: "Go to your exams" }).click();

  // a second full mock is open now, with the length from the brief
  await mock.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("/ 100")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(1:00:00|60:00|59:\d\d)$/);

  await page.goto("/me");
  await expect(page.getByText(/Until|until/).first()).toBeVisible(); // the expiry date is on the account page
});

test("Pro turns mistakes into mastered questions", async ({ page }) => {
  await newLearner(page, { pro: true });
  const first = await finishExam(page);
  const { review } = await call<Result>(page.request, "GET", `/attempts/${first}/result`);
  const key = new Map(review.map((r) => [r.question_id, r.correct_option]));

  // the vault offers a retry; two correct answers in a row are needed
  await page.goto("/vault");
  await page.getByRole("button", { name: /^Retry a mix of/ }).first().click();
  await expect(page).toHaveURL(/\/exam\//);
  const solve = async (id: string) => {
    const exam = await call<ExamView>(page.request, "GET", `/attempts/${id}`);
    await call(page.request, "POST", `/attempts/${id}/submit`, { changes: exam.questions.map((q) => answer(q.position, key.get(q.id)!)) });
  };
  await solve(page.url().split("/").pop()!);
  // each retry takes the questions that wait longest, so two rounds through the vault master all of
  // them; then every topic holds a mastered question, whichever questions the exam had
  while ((await call<VaultPage>(page.request, "GET", "/vault?status=active")).active > 0) {
    await solve((await call<{ id: string }>(page.request, "POST", "/attempts", { mode: "vault_retry" })).id);
  }
  await page.goto("/vault");
  await expect(page.getByText(/^[1-9]\d* of \d+ mastered$/).first()).toBeVisible();
  await page.getByRole("button", { name: "See the questions" }).last().click();
  const mastered = page.getByRole("button", { name: /^Mastered [1-9]/ });
  await mastered.click();
  await expect(page.getByRole("img", { name: "Mastered: 2 / 2" }).first()).toBeVisible();
});

test("Pro gets a simple explanation and a plan for the week", async ({ page }) => {
  await newLearner(page, { pro: true });
  const id = await finishExam(page);
  await page.goto(`/result/${id}`);
  await page.getByRole("button", { name: "Explain simply with AI" }).first().click();
  await expect(page.getByText("Everyday example").first()).toBeVisible();

  await page.goto("/coach");
  await page.getByRole("button", { name: "Write my plan" }).click();
  await expect(page.getByRole("heading", { name: "Your seven days" })).toBeVisible();
});

test("Free sees what Pro offers instead of an error", async ({ page }) => {
  await newLearner(page);
  const id = await finishExam(page);
  await page.goto(`/result/${id}`);
  await expect(page.getByRole("button", { name: "Explain simply with AI" })).toHaveCount(0);
  await page.getByRole("link", { name: "Explain simply with AI" }).first().click();
  await expect(page).toHaveURL(/\/pricing/);
  await page.goto("/coach");
  await expect(page.getByText("Pro gives you a personal plan")).toBeVisible();
  // asking the API directly does not help
  const direct = await page.request.post("/api/v1/attempts", { data: { mode: "vault_retry" } });
  expect(direct.status()).toBe(402);
});

test("a learner reports a wrong question", async ({ page }) => {
  await newLearner(page);
  await page.goto(`/result/${await finishExam(page)}`);
  await page.getByRole("button", { name: "Report a problem" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What is wrong with this question?").selectOption({ label: "Spelling mistake" });
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thank you. An editor will check it.")).toBeVisible();
});
