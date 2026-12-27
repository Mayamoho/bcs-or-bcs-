"use client";
// The marked answer sheet: score, all bubbles, subjects, guesses and the answers. Admins see the same page.
import { useState } from "react";
import { useText } from "@/lib/i18n";
import type { Result, ReviewItem, Summary, Tally } from "@/lib/types";
import { GuessPanel } from "./guess-panel";
import { ReviewCard } from "./review-card";
import { BubbleRow, cx, LinkButton, ProLock, Tabs } from "./ui";

/** What happened with one question. */
const statusOf = (r: ReviewItem) => (r.selected_option === null ? "skipped" : r.selected_option === r.correct_option ? "correct" : "wrong");

/** The whole result page. */
export function ResultView({ result, forAdmin }: { result: Result; forAdmin?: boolean }) {
  const { t } = useText();
  const { summary: s, review, topics } = result;
  // wrong and skipped questions
  const missed = review.filter((r) => statusOf(r) !== "correct");
  // start with the mistakes, because they teach the most
  const [show, setShow] = useState<"missed" | "all">(missed.length ? "missed" : "all");
  // the answers that are on the page now
  const visible = show === "missed" ? missed : review;

  // Jumps to one answer. A correct answer is only on the page when all are shown.
  const jump = (r: ReviewItem) => {
    if (statusOf(r) === "correct") setShow("all");
    setTimeout(() => document.getElementById(`q${r.position}`)?.scrollIntoView({ block: "start" })); // after React has drawn it
  };

  return (
    <div className="grid gap-9">
      {/* 1. The score and the marked sheet. */}
      <section>
        <ScoreHeader summary={s} />
        <Sheet review={review} onPick={jump} />
        {/* Learners read how many questions went to their vault. Admins do not need this. */}
        {missed.length > 0 && !forAdmin && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="font-medium">{t("saved14", { n: missed.length })}</p>
            <LinkButton href="/vault" kind="quiet">
              {t("vaultTitle")}
            </LinkButton>
          </div>
        )}
      </section>

      {/* 2. Subjects on the left, topics and guesses on the right. */}
      <div className="grid gap-9 lg:grid-cols-2">
        <section>
          <h2 className="mb-3">{t("bySubject")}</h2>
          <TallyList items={result.subjects} />
        </section>
        <section>
          <h2 className="mb-3">{t("byTopic")}</h2>
          {/* topics are part of Pro */}
          {result.is_pro ? <TallyList items={weakest(topics)} byTopic /> : <ProLock text={t("lockProgress")} />}
          {result.guess && (
            <div className="mt-7">
              <h2 className="mb-3">{t("guessCoach")}</h2>
              <GuessPanel report={result.guess} />
            </div>
          )}
        </section>
      </div>

      {/* 3. Every question with the right answer and its explanation. */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2>{t("review")}</h2>
          <Tabs label={t("review")} value={show} onChange={setShow} options={[["missed", t("showWrong")], ["all", t("showAll")]]} />
        </div>
        <ol className="grid gap-4">
          {visible.map((r) => (
            <li key={r.position} id={`q${r.position}`} className="scroll-mt-4">
              <ReviewCard item={r} attemptId={s.id} isPro={result.is_pro} forAdmin={forAdmin} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** The five weakest topics, without the ones that were all correct. */
const weakest = (topics: Tally[] | null) =>
  (topics ?? [])
    .filter((x) => x.accuracy < 1)
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    .slice(0, 5);

/** Score, percentage, passed or not, and the three counts. */
function ScoreHeader({ summary: s }: { summary: Summary }) {
  const { t, n, date, mode } = useText();
  return (
    <>
      <p className="text-soft">
        {mode(s.mode)}, {date(s.submitted_at)}
      </p>
      <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="text-6xl tabular-nums">{n(s.score)}</span>
        <span className="text-2xl font-medium text-soft">/ {n(s.full_marks)}</span>
        <span className={cx("text-2xl", s.passed ? "text-good" : "text-bad")}>
          {n(s.percentage)}%, {t(s.passed ? "passed" : "failed").toLowerCase()}
        </span>
      </h1>
      <p className="mt-1 text-soft">{t("passMark", { n: s.pass_percent })}</p>
      {/* the time ran out, so the server ended the exam */}
      {s.status === "auto_submitted" && <p className="mt-1 text-soft">{t("autoSent")}</p>}
      <dl className="mt-4 flex gap-7">
        {/* one number each for correct, wrong and skipped */}
        {(["correct", "wrong", "skipped"] as const).map((k) => (
          <div key={k}>
            <dd className="text-2xl font-bold tabular-nums">{n(s[k])}</dd>
            <dt className="flex items-center gap-1.5 text-sm text-soft">
              <span aria-hidden className={cx("size-3 rounded-full border-2", marks[k])} />
              {t(k)}
            </dt>
          </div>
        ))}
      </dl>
    </>
  );
}

// Three states that differ in fill and line, not only in colour.
const marks = {
  correct: "border-good bg-good text-white",
  wrong: "border-bad bg-bad-tint text-bad line-through",
  skipped: "border-line bg-white text-soft",
};

/** The whole answer sheet. A tap opens the answer. */
export function Sheet({ review, onPick }: { review: ReviewItem[]; onPick: (r: ReviewItem) => void }) {
  const { t, n } = useText();
  return (
    <div className="mt-5 grid grid-cols-10 gap-1 rounded-xl border-2 border-line bg-sheet p-2.5 sm:p-4 lg:grid-cols-[repeat(25,minmax(0,1fr))]">
      {review.map((r) => (
        <button key={r.position} type="button" onClick={() => onPick(r)} aria-label={`${n(r.position)}, ${t(statusOf(r))}`} className={cx("flex aspect-square w-full max-w-10 items-center justify-center justify-self-center rounded-full border-2 text-sm font-semibold tabular-nums", marks[statusOf(r)])}>
          {n(r.position)}
        </button>
      ))}
    </div>
  );
}

/** Subjects or topics, each with ten bubbles and "correct / all". */
function TallyList({ items, byTopic }: { items: Tally[]; byTopic?: boolean }) {
  const text = useText();
  return (
    <ul className="grid gap-3">
      {items.map((x) => (
        <li key={`${x.subject_id}-${x.topic ?? ""}`} className="flex items-center justify-between gap-3">
          <span className="min-w-0 leading-tight">
            {byTopic ? x.topic : text.subject(x)}
            {byTopic && <span className="block text-sm text-soft">{text.subject(x)}</span>}
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <BubbleRow share={x.accuracy} />
            <span className="w-11 text-right tabular-nums">
              {text.n(x.correct)}/{text.n(x.total)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
