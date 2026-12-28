// Past BCS questions, flashcards and the two quick games.
import { expect, test, type Page } from "@playwright/test";
import type { Card, Deck, ExamView } from "../src/lib/types";
import { answer, call, newLearner, watchErrors } from "./helpers";

test("a learner practises one past BCS exam and sees the progress", async ({ page }) => {
  await newLearner(page);
  await page.goto("/home");
  await page.getByRole("link", { name: /^Past BCS questions/ }).click();
  await expect(page.getByText(/^\d+ facts that the 38th to the 50th BCS asked/)).toBeVisible();
  const paper = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "46th BCS" }) });
  await expect(paper).toContainText("0 of 32 right so far");
  await paper.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByText("/ 20")).toBeVisible();
  await expect(page.getByText("46th BCS")).toBeVisible(); // the tag of the question
  const id = page.url().split("/").pop()!;
  const exam = await call<ExamView>(page.request, "GET", `/attempts/${id}`);
  expect(new Set(exam.questions.map((q) => q.bcs_no))).toEqual(new Set([46]));

  await page.goto("/past"); // a running set comes first
  await page.getByRole("link", { name: "Continue exam" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await call(page.request, "POST", `/attempts/${id}/submit`, { changes: exam.questions.map((q) => answer(q.position, "A")) });
  await page.goto(`/result/${id}`);
  await expect(page.getByText(/^Past BCS Practice,/)).toBeVisible();

  await page.goto("/past");
  await expect(paper).not.toContainText("0 of 32");
  await expect(page.getByText("Used up for today.")).toBeVisible(); // Free has one set a day
  await paper.getByRole("link", { name: "As flashcards" }).click();
  await expect(page.getByRole("heading", { name: /^Flashcards 46th BCS/ })).toBeVisible();
});

test("flashcards turn, remember and stop at the daily limit", async ({ page }) => {
  const errors = watchErrors(page);
  await newLearner(page);
  await page.goto("/play");
  await page.getByRole("link", { name: "Mixed cards" }).click();
  await expect(page.getByText("1 / 20")).toBeVisible();
  await expect(page.getByText("(Correct answer)")).toHaveCount(0); // nothing gives the answer away
  // with the keyboard
  await page.keyboard.press("ArrowRight"); // does nothing before the card is turned
  await page.keyboard.press("Space");
  await expect(page.getByText("(Correct answer)")).toBeAttached();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 / 20")).toBeVisible();
  await expect(page.getByText("This card comes back in 2 days.")).toBeVisible();
  // with the buttons
  await page.getByRole("button", { name: "Show the answer" }).click();
  await page.getByRole("button", { name: "Not yet" }).click();
  await expect(page.getByText("This card comes back tomorrow.")).toBeVisible();
  // with a finger: a short pull does nothing, a long one counts
  await page.getByRole("button", { name: "Show the answer" }).click();
  const pull = async (x: number) => {
    const card = page.locator("article");
    await card.dispatchEvent("pointerdown", { pointerType: "touch", clientX: 200, clientY: 300 });
    await card.dispatchEvent("pointermove", { pointerType: "touch", clientX: 200 + x, clientY: 300 });
    await card.dispatchEvent("pointerup", { pointerType: "touch", clientX: 200 + x, clientY: 300 });
  };
  await pull(40);
  await expect(page.getByText("3 / 20")).toBeVisible();
  await pull(140);
  await expect(page.getByText("4 / 20")).toBeVisible();
  for (let i = 4; i <= 20; i++) {
    await page.getByRole("button", { name: "Show the answer" }).click();
    await page.getByRole("button", { name: "I knew it" }).click();
  }
  await expect(page.getByRole("heading", { name: "You knew 19 of 20 cards." })).toBeVisible();
  await page.getByRole("button", { name: "More cards" }).click();
  await expect(page.getByText("Used up for today.")).toBeVisible();
  await expect(page.getByRole("link", { name: "See Pro plans" })).toBeVisible();
  // the boxes: one forgotten card, nineteen known ones
  await page.goto("/play");
  await expect(page.getByRole("listitem").filter({ hasText: "the next day" })).toHaveText(/^1/);
  await expect(page.getByRole("listitem").filter({ hasText: "after 2 days" })).toHaveText(/^19/);
  expect(errors).toEqual([]);
});

test("a card that the server cannot save comes back", async ({ page }) => {
  await newLearner(page);
  await page.goto("/play/cards");
  await page.getByRole("button", { name: "Show the answer" }).click();
  await page.route("**/api/v1/cards/*", (route) => route.abort());
  await page.getByRole("button", { name: "I knew it" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No connection" })).toBeVisible();
  await expect(page.getByText("1 / 20")).toBeVisible();
  await page.unroute("**/api/v1/cards/*");
  await page.getByRole("button", { name: "I knew it" }).click();
  await expect(page.getByText("2 / 20")).toBeVisible();
});

/** Starts a game and returns its questions, which the test needs to know the right answers. */
async function startGame(page: Page) {
  const reply = page.waitForResponse("**/api/v1/quick/rounds");
  await page.getByRole("button", { name: "Start the clock" }).click();
  return ((await (await reply).json()) as Deck).cards;
}
const rightOf = (c: Card) => c.options[c.correct_option];

test("the 60-second round counts like the exam and ends on time", async ({ page }) => {
  await page.clock.install();
  await newLearner(page);
  await page.goto("/play/rapid");
  const cards = await startGame(page);
  await expect(page.getByRole("timer")).toHaveText("60");
  const shown = async (c: Card) => (await page.locator("article p").last().textContent()) === rightOf(c);
  const say = async (yes: boolean) => page.getByRole("button", { name: yes ? "Right" : "Wrong", exact: true }).click();
  for (const c of cards.slice(0, 3)) {
    await expect(page.locator("article h2")).toHaveText(c.body);
    await say(await shown(c));
  }
  await expect(page.getByText("3 points")).toBeVisible();
  await expect(page.getByText("3 in a row")).toBeVisible();
  await say(!(await shown(cards[3]))); // a wrong call
  await expect(page.getByText("2.5 points")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: rightOf(cards[3]) })).toBeVisible();
  await page.clock.runFor("01:01");
  await expect(page.getByRole("heading", { name: "2.5 points" })).toBeVisible();
  await expect(page.getByText("3 right, 1 wrong")).toBeVisible();
  await expect(page.getByText("A new best!")).toBeVisible();
  await expect(page.getByText(cards[3].body)).toBeVisible(); // to look at once more
  await expect(page.getByText(cards[0].body)).toHaveCount(0);
  await page.goto("/play/rapid");
  await expect(page.getByText("Best on this device: 2.5")).toBeVisible();
  await expect(page.getByText("4 left today")).toBeVisible();
});

test("match the pairs: three boards, and a wrong pair is counted", async ({ page }) => {
  await newLearner(page);
  await page.goto("/play/match");
  const answers = new Map((await startGame(page)).map((c) => [c.body, rightOf(c)]));
  for (let board = 1; board <= 3; board++) {
    await expect(page.getByText(`Board ${board} of 3`)).toBeVisible();
    const [left, right] = [page.getByRole("list").nth(-2), page.getByRole("list").last()];
    const questions = await left.getByRole("button").allTextContents();
    expect(questions).toHaveLength(5);
    const choose = (text: string) => right.getByRole("button", { name: text, exact: true });
    if (board === 1) {
      await left.getByRole("button").first().click();
      await choose(answers.get(questions[1])!).click(); // does not fit
      await expect(page.getByRole("status")).toHaveText("Wrong");
    }
    for (const [i, q] of questions.entries()) {
      // either side may come first
      const steps = [() => left.getByRole("button").nth(i).click(), () => choose(answers.get(q)!).click()];
      if (i % 2) steps.reverse();
      for (const step of steps) await step();
      if (i < 4) await expect(left.getByRole("button").nth(i)).toBeDisabled();
    }
  }
  await expect(page.getByRole("heading", { name: /^All pairs found in \d+ seconds$/ })).toBeVisible();
  await expect(page.getByText("Wrong tries: 1")).toBeVisible();
  await expect(page.getByText("A new best!")).toBeVisible();
});
