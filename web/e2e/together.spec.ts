// Searching and saving questions, own quizzes, the answer sheet, challenges, all results and the FAQ.
import { expect, test } from "@playwright/test";
import type { ChallengeBoard, ExamView } from "../src/lib/types";
import { answer, call, fill, finishExam, newLearner, startExam, watchErrors } from "./helpers";

test("a learner finds a question in spite of a wrong spelling and saves it", async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await newLearner(page);
  await page.goto("/past");
  await page.getByRole("searchbox", { name: "Type any word, name or topic" }).fill("Shakespere"); // one letter is missing
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=Shakespere$/);
  await expect(page.getByRole("heading", { name: /^\d+ questions found for “Shakespere”$/ })).toBeVisible();
  if (isMobile) await expect(page.getByRole("link", { name: "Questions", exact: true })).toHaveAttribute("aria-current", "page"); // still in the question bank
  const first = page.getByRole("article").first();
  await expect(first).toContainText(/Shakespeare/);
  await first.getByRole("button", { name: "Save" }).click();
  await expect(first.getByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("article").first().getByRole("button", { name: "Saved" })).toBeVisible();
  await page.goto("/vault?set=saved");
  await expect(page.getByText(/Shakespeare/).first()).toBeVisible();

  // the filter, a search without a result, and the way back
  await page.goto("/search?q=Shakespere");
  await page.getByRole("combobox", { name: "Subject" }).selectOption({ label: "Mathematical Reasoning" });
  await expect(page.getByText("No questions found for “Shakespere”.")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.goto("/search");
  await page.getByRole("button", { name: "1971", exact: true }).click();
  await expect(page.getByRole("article").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("every idea on the search page finds something", async ({ page }) => {
  await newLearner(page);
  for (const lang of ["en", "bn"]) {
    await page.goto("/search");
    await page.evaluate((l) => localStorage.setItem("bcs-lang", l), lang);
    await page.reload();
    const suggestions = page.getByRole("main").getByRole("listitem");
    await expect(suggestions).toHaveCount(5);
    await expect(suggestions.first()).toHaveText(lang === "bn" ? "সংবিধান" : "Shakespeare");
    const ideas = await suggestions.allTextContents();
    for (const word of ideas) expect((await call<{ total: number }>(page.request, "GET", `/study?q=${encodeURIComponent(word)}`)).total, word).toBeGreaterThan(2);
  }
});

test("Free builds a quiz with two subjects and an own pace", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await page.getByRole("link", { name: /^Custom quiz/ }).first().click();
  await expect(page.getByRole("heading", { name: "20 questions, 12 minutes" })).toBeVisible();
  for (const pro of ["My mistakes", "Saved questions", "50", "100"]) await expect(page.getByRole("group").getByLabel(pro)).toBeDisabled();
  await fill(page.getByRole("radio", { name: "Past BCS questions" }));
  await fill(page.getByRole("checkbox", { name: "General Science" }));
  await fill(page.getByRole("checkbox", { name: "Bangladesh Affairs" }));
  await fill(page.getByRole("radio", { name: "10", exact: true }));
  await fill(page.getByRole("radio", { name: "60 seconds (relaxed)" }));
  await expect(page.getByRole("heading", { name: "10 questions, 10 minutes" })).toBeVisible();
  await expect(page.getByText("3 left today")).toBeVisible();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByRole("timer")).toHaveText(/^(10:00|9:5\d)$/);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(new Set(exam.questions.map((q) => q.subject))).toEqual(new Set(["General Science", "Bangladesh Affairs"]));
  expect(exam.questions.every((q) => q.bcs_no > 0)).toBe(true);
  await page.goto("/quiz");
  await expect(page.getByRole("link", { name: "Continue exam" })).toBeVisible();
});

test("Pro makes a quiz from the own mistakes", async ({ page }) => {
  await newLearner(page, { pro: true });
  await finishExam(page);
  await page.goto("/quiz");
  await fill(page.getByRole("radio", { name: "My mistakes" }));
  await fill(page.getByRole("radio", { name: "10", exact: true }));
  await fill(page.getByRole("radio", { name: "20 seconds (fast)" }));
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${page.url().split("/").pop()}`);
  expect(exam.mode).toBe("vault_retry");
  expect(exam.questions).toHaveLength(10);
});

test("the answer sheet and the question show the same answer", async ({ page, isMobile }) => {
  await newLearner(page);
  const exam = await startExam(page, "quick_run");
  await page.goto(`/exam/${exam.id}`);
  if (isMobile) await page.getByRole("button", { name: "Question list" }).click();
  await page.getByRole("button", { name: "OMR sheet" }).click();
  const row = (n: number) => page.getByRole("radiogroup", { name: `Question ${n}`, exact: true });
  await expect(page.getByRole("radiogroup", { name: /^Question \d+$/ })).toHaveCount(50);
  await fill(row(1).getByRole("radio", { name: "C" }));
  await fill(row(50).getByRole("radio", { name: "B" }));
  await fill(row(50).getByRole("radio", { name: "D" })); // an answer can change
  await expect(page.getByText("2 answered").last()).toBeVisible(); // on a phone the list beside the question is hidden
  await row(50).getByRole("button", { name: "Question 50" }).click();
  await expect(page.getByText("50 / 50")).toBeVisible();
  await expect(page.locator("main").getByRole("radio").nth(3)).toBeChecked();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const saved = await call<ExamView>(page.request, "GET", `/attempts/${exam.id}`);
  expect([saved.questions[0].selected_option, saved.questions[1].selected_option, saved.questions[49].selected_option]).toEqual(["C", null, "D"]);
});

test("two friends play the same questions and compare their scores", async ({ page, browser }) => {
  const errors = watchErrors(page);
  await newLearner(page);
  await page.goto("/home");
  await page.getByRole("link", { name: /^Challenge a friend/ }).click();
  await expect(page.getByText("You haven’t created a challenge yet.")).toBeVisible();
  await page.getByRole("button", { name: "Create a challenge" }).click();
  await expect(page).toHaveURL(/\/challenge\/[A-Z2-9]{8}$/);
  const code = page.url().split("/").pop()!;
  await expect(page.getByText("No one has joined yet.")).toBeVisible();
  await page.getByRole("button", { name: "Start the exam" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByText("1 / 10")).toBeVisible();
  const mine = page.url().split("/").pop()!;
  await call(page.request, "POST", `/attempts/${mine}/submit`, { changes: [] }); // nothing answered: 0 points

  // the friend has no account yet
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin, extraHTTPHeaders: { "X-Forwarded-For": `10.88.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } });
  const friend = await other.newPage();
  await friend.addInitScript(() => localStorage.setItem("bcs-lang", "en"));
  await friend.goto(`/c/${code.toLowerCase()}`);
  await expect(friend.getByRole("heading", { name: "Nadia T. has challenged you" })).toBeVisible();
  await friend.getByRole("link", { name: "Accept the challenge" }).click();
  await expect(friend).toHaveURL(/\/register\?next=/);
  await friend.getByLabel("Name").fill("Tanvir Friend");
  await friend.getByLabel("Email").fill(`friend-${Date.now()}@bcs.test`);
  await friend.getByLabel("Password").fill("practice-52-daily");
  await friend.getByRole("button", { name: "Create account" }).click();
  await expect(friend).toHaveURL(new RegExp(`/challenge/${code}$`, "i"));
  await expect(friend.getByText("You can see everyone's score after you finish your exam.")).toBeVisible();
  await expect(friend.getByText("0 points")).toHaveCount(0); // still a secret
  await friend.getByRole("button", { name: "Start the exam" }).click();
  await expect(friend).toHaveURL(/\/exam\//);
  const theirs = await call<ExamView>(friend.request, "GET", `/attempts/${friend.url().split("/").pop()}`);
  expect(theirs.questions).toHaveLength(10);
  await call(friend.request, "POST", `/attempts/${theirs.id}/submit`, { changes: theirs.questions.map((q) => answer(q.position, "A")) });
  await friend.goto(`/result/${theirs.id}`);
  await friend.getByRole("main").getByRole("link", { name: "Leaderboard" }).click(); // from the result to the friends; the menu has a link of this name, too
  await expect(friend).toHaveURL(new RegExp(`/challenge/${code}$`, "i"));
  await expect(friend.getByRole("listitem").filter({ hasText: "Tanvir F. (You)" })).toBeVisible();

  const board = await call<ChallengeBoard>(page.request, "GET", `/challenges/${code}`);
  expect(board.rows).toHaveLength(2);
  expect(board.rows[0].points!).toBeGreaterThanOrEqual(board.rows[1].points!);
  await page.goto(`/challenge/${code}`);
  await expect(page.getByRole("listitem").filter({ hasText: "Tanvir F." })).toContainText(/points?/);
  await expect(page.getByRole("button", { name: "Share the link" })).toBeVisible();
  await page.goto("/challenge");
  await expect(page.getByRole("link", { name: /^Your challenge/ })).toContainText("2 joined");
  await other.close();
  expect(errors).toEqual([]);
});

test("a wrong link explains itself", async ({ page }) => {
  await page.goto("/c/WRONGXYZ");
  await expect(page.getByText("We could not find this challenge.")).toBeVisible();
  await newLearner(page);
  await page.goto("/challenge/WRONGXYZ");
  await expect(page.getByText("We could not find this challenge.")).toBeVisible();
});

test("all results can be filtered", async ({ page }) => {
  await newLearner(page);
  await finishExam(page, "quick_run");
  await finishExam(page, "daily_practice");
  await page.goto("/progress");
  await page.getByRole("link", { name: "See all results" }).click();
  await expect(page.getByRole("heading", { name: "All your exam results" })).toBeVisible();
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await page.getByRole("combobox", { name: "Exam type" }).selectOption({ label: "Daily Practice" });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Daily Practice");
  await page.getByRole("combobox", { name: "Exam type" }).selectOption({ label: "Full Mock Exam" });
  await expect(page.getByText("No results match this filter.")).toBeVisible();
});

test("the FAQ opens answers and finds words", async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page.getByRole("link", { name: isMobile ? "See all questions" : "FAQ" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Frequently asked questions" })).toBeVisible();
  const answerText = page.getByText("You get 1 mark for each correct answer");
  await expect(answerText).toBeHidden();
  await page.getByText("How is an exam marked?").click();
  await expect(answerText).toBeVisible();
  await page.getByRole("searchbox", { name: "Search the FAQ" }).fill("gemini");
  await expect(page.getByText("How is an exam marked?")).toHaveCount(0);
  await expect(page.getByText("Who writes the AI explanations?")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search the FAQ" }).fill("xyzxyz");
  await expect(page.getByText("No answers found.")).toBeVisible();
  expect(errors).toEqual([]);
});
