"use client";
// The marked answer sheet: score, all questions, subjects, topics, guesses and the answers. Admins see the same page.
import { Flag } from "lucide-react";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { REAL } from "@/lib/stats";
import type { Result, ReviewItem, Summary } from "@/lib/types";
import { SplitBar } from "./bars";
import { GuessPanel } from "./guess-panel";
import { ReviewCard } from "./review-card";
import { SubjectList, WeakTopics } from "./tally-lists";
import { cx, LinkButton, menuClass, ProLock, Tabs } from "./ui";

/** What happened with one question. */
const statusOf = (r: ReviewItem) => (r.selected_option === null ? "skipped" : r.selected_option === r.correct_option ? "correct" : "wrong");

/** The whole result page. */
export function ResultView({ result, forAdmin }: { result: Result; forAdmin?: boolean }) {
  const { t, n, subject } = useText();
  const { summary: s, review } = result;
  // The lists that can be shown: mistakes first, because they teach the most.
  const lists = {
    missed: review.filter((r) => statusOf(r) !== "correct"),
    marked: review.filter((r) => r.is_marked),
    guessed: review.filter((r) => r.is_guess),
    all: review,
  };
  const [show, setShow] = useState<keyof typeof lists>(lists.missed.length ? "missed" : "all");
  const [only, setOnly] = useState(0); // one subject, or 0 for all
  const visible = lists[show].filter((r) => !only || r.subject_id === only);

  // Jumps to one answer, or to the start of the list.
  const scroll = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" })); // after React has drawn it
  const jump = (r: ReviewItem) => {
    setOnly(0);
    if (statusOf(r) === "correct") setShow("all"); // a correct answer is only on the page when all are shown
    else setShow("missed");
    scroll(`q${r.position}`);
  };
  const see = (subjectId: number) => {
    setShow("missed");
    setOnly(subjectId);
    scroll("review");
  };
  const focus = [...result.subjects].sort((a, b) => b.wrong + b.skipped - a.wrong - a.skipped)[0];
  const tabs: [keyof typeof lists, string][] = [["missed", t("showWrong")], ["all", t("showAll")]];
  if (lists.marked.length) tabs.push(["marked", `${t("showMarked")} ${n(lists.marked.length)}`]);
  if (lists.guessed.length) tabs.push(["guessed", `${t("showGuessed")} ${n(lists.guessed.length)}`]);

  return (
    <div className="grid grid-cols-1 gap-8">
      {/* 1. The score, where the marks went, and the marked sheet. */}
      <section>
        <ScoreHeader summary={s} />
        <nav aria-label={t("result")} className="mt-3 flex flex-wrap gap-x-5">
          {([["review", "review"], ["subjects", "bySubject"], ["topics", "byTopic"]] as const).map(([id, label]) => (
            <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center font-medium text-link underline underline-offset-4">
              {t(label)}
            </a>
          ))}
        </nav>
        {!forAdmin && focus && lists.missed.length > 0 && (
          <div className="mt-3 rounded-lg bg-sheet p-4">
            <h2 className="text-xl">{t("nextStep")}</h2>
            <p className="mt-1">{t("focusNext", { s: subject(focus), n: focus.wrong + focus.skipped })}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-5">
              <button className="min-h-11 font-medium text-link underline" onClick={() => see(focus.subject_id)}>{t("reviewThese")}</button>
              <LinkButton kind="quiet" href={`/search?subject=${focus.subject_id}`}>{t("studySubject")}</LinkButton>
            </div>
          </div>
        )}
        <Sheet review={review} onPick={jump} />
        {/* Learners read how many questions went to their vault. Admins do not need this. */}
        {lists.missed.length > 0 && !forAdmin && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="font-medium">{t("saved14", { n: lists.missed.length })}</p>
            <LinkButton href="/vault" kind="quiet">
              {t("vaultTitle")}
            </LinkButton>
          </div>
        )}
      </section>

      {/* 2. Subjects with their topics. */}
      <section>
        <h2 id="subjects" className="mb-3 scroll-mt-4 text-3xl">{t("bySubject")}</h2>
        <SubjectList subjects={result.subjects} topics={result.topics} summary={s} onSee={see} readOnly={forAdmin} />
      </section>

      {/* 3. Weak topics on the left, marks and guesses on the right. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section>
          <h2 id="topics" className="mb-3 scroll-mt-4 text-3xl">{t("byTopic")}</h2>
          {/* topics are part of Pro */}
          {result.is_pro ? <WeakTopics topics={result.topics ?? []} summary={s} readOnly={forAdmin} /> : <ProLock text={t("lockProgress")} />}
        </section>
        <div className="grid content-start grid-cols-1 gap-12">
          <section>
            <h2 className="mb-2 flex items-center gap-2 text-3xl">
              <Flag className="size-5 fill-marker" aria-hidden />
              {t("markedTitle")}
            </h2>
            {lists.marked.length ? (
              <>
                <p>{t("markedText", { n: lists.marked.length, r: lists.marked.filter((r) => statusOf(r) === "correct").length })}</p>
                {!forAdmin && (
                  <LinkButton href="/vault?set=saved" kind="quiet" className="mt-3">
                    {t("openVault")}
                  </LinkButton>
                )}
              </>
            ) : (
              <p className="text-soft">{t("markedNone")}</p>
            )}
          </section>
          {result.guess && (
            <section>
              <h2 className="mb-3 text-3xl">{t("guessCoach")}</h2>
              <GuessPanel report={result.guess} />
            </section>
          )}
        </div>
      </div>

      {/* 4. Every question with the right answer and its explanation. */}
      <section id="review" className="scroll-mt-4">
        <h2 className="mb-3 text-3xl">{t("review")}</h2>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Tabs label={t("review")} value={show} onChange={setShow} options={tabs} />
          <select aria-label={t("subject")} value={only} onChange={(e) => setOnly(Number(e.target.value))} className={menuClass}>
            <option value={0}>{t("allSubjects")}</option>
            {result.subjects.map((x) => (
              <option key={x.subject_id} value={x.subject_id}>
                {subject(x)}
              </option>
            ))}
          </select>
        </div>
        {!visible.length && <p className="py-6 text-soft">{t("emptySet")}</p>}
        <ol className="grid gap-6">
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

/** Score, percentage, passed or not, and what brought and cost marks. */
function ScoreHeader({ summary: s }: { summary: Summary }) {
  const { t, n, date, mode } = useText();
  const seconds = (Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 1000;
  const minus = s.wrong * s.marks_wrong; // taken away for wrong answers
  return (
    <>
      <p className="text-soft">
        {mode(s.mode)}, {date(s.submitted_at)}
      </p>
      <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="text-7xl leading-none tabular-nums">{n(s.score)}</span>
        <span className="text-2xl font-medium text-soft">/ {n(s.full_marks)}</span>
        <span className={cx("rounded border-3 border-edge px-3 text-2xl leading-normal text-black", s.passed ? "bg-hit" : "bg-miss")}>
          {n(s.percentage)}%, {t(s.passed ? "passed" : "failed").toLowerCase()}
        </span>
      </h1>
      <p className="mt-1 text-soft">{t("passMark", { n: s.pass_percent })}</p>
      {/* the time ran out, so the server ended the exam */}
      {s.status === "auto_submitted" && <p className="mt-1 text-soft">{t("autoSent")}</p>}
      <div className="mt-5 max-w-2xl">
        <h2 className="mb-2 text-lg">{t("wonLost")}</h2>
        <SplitBar tally={{ ...s, before: null }} tall />
        {/* one number each for right, wrong and empty */}
        <dl className="mt-2 grid grid-cols-3 gap-3">
          {([["correct", s.correct, `+${n(s.correct * s.marks_right)}`], ["wrong", s.wrong, minus ? `−${n(minus)}` : n(0)], ["skipped", s.skipped, n(0)]] as const).map(([k, count, marks]) => (
            <div key={k}>
              <dt className="text-sm text-soft">
                <b className="font-head text-xl text-ink tabular-nums">{n(count)}</b> {t(k)}
              </dt>
              <dd className={cx("font-head text-3xl leading-tight font-extrabold tabular-nums", k === "correct" ? "text-good" : k === "wrong" ? "text-bad" : "text-soft")}>{marks}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2">{minus > 0 ? t("ifEmpty", { n: minus, m: s.score + minus }) : t("noLoss")}</p>
        {seconds > 0 && <p className="text-soft">{t("tempo", { m: Math.max(Math.round(seconds / 60), 1), s: Math.max(Math.round(seconds / s.question_count), 1), r: REAL.secondsEach })}</p>}
      </div>
    </>
  );
}

// Three states that differ in fill and line, not only in colour.
const marks = {
  correct: "border-edge bg-hit text-black",
  wrong: "border-edge bg-miss text-black line-through",
  skipped: "border-dashed border-edge bg-card text-ink",
};

/** All questions as small tiles. A tap opens the answer. */
export function Sheet({ review, onPick }: { review: ReviewItem[]; onPick: (r: ReviewItem) => void }) {
  const { t, n } = useText();
  return (
    <div className="mt-5 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(20,minmax(0,1fr))] lg:grid-cols-[repeat(25,minmax(0,1fr))]">
      {review.map((r) => (
        <button key={r.position} type="button" onClick={() => onPick(r)} aria-label={`${n(r.position)}, ${t(statusOf(r))}`} className={cx("flex h-8 w-full items-center justify-center rounded border-2 text-sm font-semibold tabular-nums", marks[statusOf(r)])}>
          {n(r.position)}
        </button>
      ))}
    </div>
  );
}
