// Staff pages. They run on a desktop screen.
import { expect, test } from "@playwright/test";
import type { PastBank } from "../src/lib/types";
import { call, fill, finishExam, loginAs, newLearner, watchErrors } from "./helpers";

test("only staff can open the admin pages", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=/); // visitors log in first
  await newLearner(page);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/home/); // learners go back to their app
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(403);
});

test("an admin adds, finds, changes and deletes a question", async ({ page }) => {
  const errors = watchErrors(page);
  const text = `Which test wrote question ${Date.now()}?`;
  await loginAs(page, "admin@bcs.test");
  await page.goto("/admin/questions");
  await page.getByRole("button", { name: "Add question" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByLabel("Question", { exact: true })).toHaveAttribute("aria-invalid", "true"); // each field says what is missing

  await dialog.getByLabel("Topic").selectOption({ index: 1 });
  await dialog.getByLabel("Question", { exact: true }).fill(text);
  for (const l of ["A", "B", "C", "D"]) await dialog.getByRole("textbox", { name: `Option ${l}` }).fill(`Answer ${l}`);
  await fill(dialog.getByRole("radio", { name: "Option C is correct" }));
  await dialog.getByLabel("Explanation").fill("The end-to-end test wrote it.");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("searchbox").fill(text);
  await page.getByRole("button", { name: "Search" }).click();
  const row = page.getByRole("row").filter({ hasText: text });
  await expect(row).toContainText("C Answer C");
  await row.getByRole("button", { name: "Edit" }).click();
  await dialog.getByRole("textbox", { name: "Option C" }).fill("Changed answer");
  await dialog.getByLabel("Asked in BCS number").fill("49");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Changed answer");
  await expect(row).toContainText("BCS 49"); // learners find it under Past BCS now
  expect((await call<PastBank>(page.request, "GET", "/question-bank")).papers.map((p) => p.bcs_no)).toContain(49);
  await row.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No question matches.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a CSV import adds good rows once and names the bad ones", async ({ page }) => {
  const id = Date.now();
  const csv = `subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation
General Science,Physics,"Imported question ${id}, with বাংলা?",ক,খ,গ,ঘ,B,Because
General Science,Physics,Broken question ${id},a,b,c,d,X,No such option`;
  const upload = { name: "questions.csv", mimeType: "text/csv", buffer: Buffer.from(csv) };
  await loginAs(page, "admin@bcs.test");
  await page.goto("/admin/questions");
  for (const expected of ["1 added, 0 skipped", "0 added, 1 skipped"]) {
    await page.getByRole("button", { name: "Import CSV" }).click();
    await page.getByLabel("CSV file").setInputFiles(upload);
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText(expected);
    await expect(page.getByRole("dialog")).toContainText("Line 3");
    await page.getByRole("button", { name: "Close" }).last().click();
  }
  const { items } = await call<{ items: { id: number; body: string }[] }>(page.request, "GET", `/admin/questions?q=${id}`);
  expect(items[0].body).toContain("বাংলা");
  await call(page.request, "DELETE", `/admin/questions/${items[0].id}`);
});

test("an admin sees a learner's result, gives Pro days and suspends the account", async ({ page, browser }) => {
  const learner = await browser.newPage();
  const email = await newLearner(learner);
  await finishExam(learner);
  await loginAs(page, "admin@bcs.test");

  await page.goto("/admin/results");
  await page.getByRole("searchbox").fill(email);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("row").filter({ hasText: email }).getByRole("link", { name: "Open" }).click();
  await expect(page.getByText("Pass mark 50%")).toBeVisible();

  await page.goto("/admin/users");
  await page.getByRole("searchbox").fill(email);
  await page.getByRole("button", { name: "Search" }).click();
  const row = page.getByRole("row").filter({ hasText: email });
  await row.getByRole("button", { name: "Manage" }).click();
  await page.getByLabel("Give Pro days without payment").fill("3");
  await page.getByRole("button", { name: "Give days" }).click();
  await expect(row).toContainText("Pro until");
  await learner.goto("/coach");
  await expect(learner.getByRole("button", { name: "Create my study plan" })).toBeVisible(); // Pro works at once

  await row.getByRole("button", { name: "Manage" }).click();
  await page.getByLabel("Status").selectOption("suspended");
  await page.getByRole("button", { name: "Save access" }).click();
  await expect(row).toContainText("Suspended");
  expect((await learner.request.post("/api/v1/auth/refresh")).status()).toBe(401); // the session cannot be renewed
  await learner.close();
});
