"use client";
// The exam. On a phone everything you tap is in the lower half, within reach of one thumb.
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff, Flag, Grid3x3, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useStay } from "@/lib/back";
import { clock, countAnswers, type Answer } from "@/lib/exam";
import { ExamRunner } from "@/lib/examRunner";
import { useText } from "@/lib/i18n";
import { LETTERS, type ExamQuestion } from "@/lib/types";
import { AnswerSheet } from "./answer-sheet";
import { BackButton, BcsTag, Bubble, Button, cx, Dialog, LinkButton, Loading, Tabs, useLetter } from "./ui";

/** The whole exam page: loads the exam, shows one question at a time and ends it. */
export function ExamScreen({ id }: { id: string }) {
  // The runner holds the exam: clock, answers, saving. It lives as long as this page.
  const [runner] = useState(() => new ExamRunner(id));
  // React draws the page again whenever the runner reports a change.
  const state = useSyncExternalStore(runner.subscribe, runner.snapshot, runner.snapshot);
  const [index, setIndex] = useState(0); // which question is on the screen
  const [sheet, setSheet] = useState<"palette" | "submit" | "leave" | null>(null); // which window is open
  const router = useRouter();
  const cache = useQueryClient();
  const { t } = useText();

  // Start, and correct the clock whenever the phone wakes up or gets a connection.
  useEffect(() => {
    void runner.load();
    const visible = () => (document.visibilityState === "visible" ? runner.wake() : void runner.save());
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", runner.wake);
    return () => {
      runner.stop();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", runner.wake);
    };
  }, [runner]);

  // Leave the page when the exam is over.
  useEffect(() => {
    if (state.phase === "done") {
      void cache.invalidateQueries(); // home, vault and progress have new numbers
      router.replace(`/result/${id}`);
    }
    if (state.phase === "loggedOut") router.replace(`/login?next=/exam/${id}`);
  }, [state.phase, id, router, cache]);

  // Back closes an open window first. Without one it asks whether to leave the running exam.
  const leave = useStay(state.phase === "running" || state.phase === "submitting", () => setSheet(sheet ? null : "leave"));

  // The ID is wrong, or the exam belongs to somebody else.
  if (state.phase === "missing")
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-20 text-center">
        <p>{t("examGone")}</p>
        <LinkButton href="/home">{t("home")}</LinkButton>
      </div>
    );
  // Still loading, or already on the way to another page.
  if (!state.view || state.phase === "done" || state.phase === "loggedOut") return <Loading />;
  // The last answers are on their way to the server.
  if (state.phase === "submitting")
    return (
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <LoaderCircle className="size-8 animate-spin text-link" aria-hidden />
        {state.timeUp && <p className="text-lg font-semibold">{t("timeUp")}</p>}
        {state.sync === "offline" && <p className="max-w-sm text-soft">{t("sendFail")}</p>}
      </div>
    );

  // From here on the exam is running.
  const { questions } = state.view;
  const question = questions[index];
  const answer = state.answers[question.position];
  const counts = countAnswers(state.answers);
  // Opens a question. The number always stays between the first and the last one.
  const go = (to: number) => {
    setIndex(Math.min(Math.max(to, 0), questions.length - 1));
    setSheet(null);
    window.scrollTo(0, 0);
  };
  // used twice: beside the question on a computer, in a window on a phone
  const palette = <Palette questions={questions} answers={state.answers} index={index} onGo={go} onSubmit={() => setSheet("submit")} onChange={(position, change) => runner.change(position, change)} />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col lg:grid lg:grid-cols-[1fr_20rem] lg:gap-8 lg:px-6">
      <main className="flex min-w-0 flex-1 flex-col">
        {/* stays at the top: the way out, number of the question, saved or not, clock */}
        <header className="sticky top-0 z-10 border-b-3 border-edge bg-card px-4 pt-3 pb-2.5 lg:mt-4 lg:rounded-xl lg:border-3">
          <div className="flex items-center justify-between gap-3">
            <BackButton small />
            <Position now={index + 1} total={questions.length} />
            <SyncState sync={state.sync} />
            <Clock runner={runner} />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-soft">
            <span>{t("examDone", { a: counts.answered, b: questions.length, n: counts.marked })}</span>
            <span>{t("markGuide", { a: state.view.marks_correct_x100 / 100, b: state.view.marks_wrong_x100 / 100 })}</span>
          </div>
          <Ticks questions={questions} answers={state.answers} index={index} />
        </header>

        {/* a new `key` gives every question a fresh start, so nothing of the last one stays */}
        <Question key={question.position} question={question} answer={answer} onChange={(change) => runner.change(question.position, change)} notes />

        {/* stays at the bottom, near the thumb */}
        <footer className="sticky bottom-0 grid grid-cols-[1fr_auto_1fr] gap-2 border-t-3 border-edge bg-paper px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button kind="quiet" disabled={index === 0} onClick={() => go(index - 1)}>
            {t("prev")}
          </Button>
          <Button kind="quiet" className="lg:hidden" aria-label={t("palette")} onClick={() => setSheet("palette")}>
            <Grid3x3 className="size-5" aria-hidden />
          </Button>
          {/* the last question has "Submit" instead of "Next" */}
          {index < questions.length - 1 ? (
            <Button className="lg:col-start-3" onClick={() => go(index + 1)}>
              {t("next")}
            </Button>
          ) : (
            <Button className="lg:col-start-3" onClick={() => setSheet("submit")}>
              {t("submit")}
            </Button>
          )}
        </footer>
      </main>

      {/* on a computer all questions are always visible on the right */}
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-l-3 border-edge py-4 pr-2 pl-6 lg:block">
        <h2 className="mb-3">{t("palette")}</h2>
        {palette}
      </aside>

      {/* on a phone they open in a window */}
      {sheet === "palette" && (
        <Dialog title={t("palette")} onClose={() => setSheet(null)}>
          {palette}
        </Dialog>
      )}
      {/* asks before the exam ends and says how many questions are still empty */}
      {sheet === "submit" && (
        <Dialog title={t("submitAsk")} onClose={() => setSheet(null)}>
          <p>{t("submitText", { left: counts.left, marked: counts.marked })}</p>
          <div className="mb-4 flex flex-wrap gap-x-4 font-medium text-link underline">
            {counts.left > 0 && <button className="min-h-11" onClick={() => go(questions.findIndex((q) => !state.answers[q.position].selected))}>{t("goBlank")}</button>}
            {counts.marked > 0 && <button className="min-h-11" onClick={() => go(questions.findIndex((q) => state.answers[q.position].marked))}>{t("goFlag")}</button>}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button kind="quiet" onClick={() => setSheet(null)}>
              {t("keep")}
            </Button>
            <Button onClick={() => runner.submit()}>{t("submit")}</Button>
          </div>
        </Dialog>
      )}
      {sheet === "leave" && (
        <LeaveDialog
          text={t("leaveText")}
          onStay={() => setSheet(null)}
          onLeave={() => {
            void runner.save(); // the last tap may still wait for its request
            leave();
          }}
        />
      )}
    </div>
  );
}

/** Asks before somebody leaves a running exam. Staying is the main button. */
export function LeaveDialog({ text, onStay, onLeave }: { text: string; onStay: () => void; onLeave: () => void }) {
  const { t } = useText();
  return (
    <Dialog title={t("leaveAsk")} onClose={onStay}>
      <p className="mb-5">{text}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button kind="quiet" onClick={onLeave}>
          {t("leave")}
        </Button>
        <Button onClick={onStay}>{t("keep")}</Button>
      </div>
    </Dialog>
  );
}

/** "3 / 50" */
export function Position({ now, total }: { now: number; total: number }) {
  const { n } = useText();
  return (
    <p className="font-head text-xl font-extrabold tabular-nums">
      {n(now)} <span className="font-normal text-soft">/ {n(total)}</span>
    </p>
  );
}

/** Says whether the answers are on the server. */
function SyncState({ sync }: { sync: "saved" | "saving" | "offline" }) {
  const { t } = useText();
  return (
    <p role="status" className={cx("flex items-center gap-1.5 text-sm leading-tight", sync === "offline" ? "font-medium text-bad" : "text-soft")}>
      {sync === "offline" && <CloudOff className="size-4 shrink-0" aria-hidden />}
      {t(sync === "saved" ? "stSaved" : sync === "saving" ? "stSaving" : "stOffline")}
    </p>
  );
}

/** The clock redraws itself, so the question does not have to. */
export function Clock({ runner }: { runner: Pick<ExamRunner, "left"> }) {
  const { digits, t } = useText();
  // Asks for a new drawing four times a second, so the clock never seems to jump.
  const tick = useCallback((redraw: () => void) => {
    const timer = setInterval(redraw, 250);
    return () => clearInterval(timer);
  }, []);
  // the time left comes from the runner; nothing is counted here
  const seconds = useSyncExternalStore(tick, () => Math.ceil(runner.left() / 1000), () => 0);
  return (
    // red in the last minute
    <p role="timer" aria-label={t("left")} className={cx("tone rounded-full border-3 border-edge px-3.5 font-head text-xl font-extrabold tabular-nums", seconds <= 60 ? "bg-miss" : "tone-lime")}>
      {digits(clock(seconds * 1000))}
    </p>
  );
}

/** One small mark per question, like the timing marks on the edge of an answer sheet. */
export function Ticks({ questions, answers, index }: { questions: ExamQuestion[]; answers: Record<number, Answer>; index: number }) {
  return (
    // more than 100 questions leave no room for gaps on a phone
    <div aria-hidden className={cx("mt-2 flex h-4 items-end", questions.length <= 100 && "gap-px")}>
      {questions.map((q, i) => {
        const a = answers[q.position];
        // yellow = marked for review, dark = answered
        return <span key={q.position} className={cx("flex-1", i === index ? "h-4" : "h-2", a.marked ? "bg-marker" : a.selected ? "bg-ink" : i === index ? "bg-done" : "bg-line")} />;
      })}
    </div>
  );
}

/** One question with its four bubbles. */
export function Question({ question, answer, onChange, notes }: { question: ExamQuestion; answer: Answer; onChange: (change: Partial<Answer>) => void; notes?: boolean }) {
  const { t, subject } = useText();
  const letter = useLetter();
  return (
    <section className="flex flex-1 flex-col px-4 py-4">
      <p className="mb-1 flex flex-wrap items-center gap-2 text-sm text-soft">
        {subject(question)} <BcsTag no={question.bcs_no} />
      </p>
      <h1 id="question" className="font-sans text-lg leading-normal font-semibold whitespace-pre-line sm:text-xl sm:leading-normal">
        {question.body}
      </h1>
      {/* the options sit at the bottom of a phone, near the thumb */}
      <div role="radiogroup" aria-labelledby="question" className="mt-auto grid gap-3 pt-8 lg:mt-0 lg:max-w-2xl">
        {/* one row per option: a hidden radio button for the keyboard, a bubble for the eye */}
        {LETTERS.map((l) => {
          const chosen = answer.selected === l;
          return (
            <label key={l} className={cx("flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border-3 border-edge py-2 pr-4 pl-2.5 text-base leading-normal has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", chosen ? "bg-marker-tint font-semibold shadow-[4px_4px_0_var(--shade)]" : "bg-card hover:bg-sheet")}>
              <input type="radio" name={`q${question.position}`} className="sr-only" checked={chosen} onChange={() => onChange({ selected: l })} />
              <Bubble tone={chosen ? "ink" : "empty"}>{letter(l)}</Bubble>
              <span className="min-w-0 break-words">{question.options[l]}</span>
            </label>
          );
        })}
      </div>
      {/* Mark for review, "I'm guessing" and "Clear answer". The last two need a chosen answer. */}
      <div className="mt-4 flex flex-wrap gap-2 lg:max-w-2xl">
        <Toggle on={answer.marked} onClick={() => onChange({ marked: !answer.marked })}>
          <Flag className={cx("size-4", answer.marked && "fill-black")} aria-hidden />
          {t("mark")}
        </Toggle>
        {answer.selected && (
          <>
            <Toggle on={answer.guess} onClick={() => onChange({ guess: !answer.guess })}>
              {t("guess")}
            </Toggle>
            <button type="button" className="min-h-11 px-3 text-soft underline underline-offset-4" onClick={() => onChange({ selected: null })}>
              {t("clear")}
            </button>
          </>
        )}
      </div>
      {/* what happens with a mark or a guess after the exam */}
      {notes && (answer.marked || (answer.guess && answer.selected)) && (
        <p className="mt-2 text-sm text-soft lg:max-w-2xl">{[answer.marked && t("markNote"), answer.guess && answer.selected && t("guessNote")].filter(Boolean).join(" ")}</p>
      )}
    </section>
  );
}

/** A small button that stays pressed, such as "Mark for review". */
function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx("inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-edge px-4 font-medium", on ? "bg-marker text-black" : "bg-card")}>
      {children}
    </button>
  );
}

/** All questions as tiles with their state, or as an answer sheet with bubbles. */
export function Palette({ questions, answers, index, onGo, onSubmit, onChange }: { questions: ExamQuestion[]; answers: Record<number, Answer>; index: number; onGo: (i: number) => void; onSubmit: () => void; onChange?: (position: number, change: Partial<Answer>) => void }) {
  const { t, n } = useText();
  const [view, setView] = useState<"tiles" | "sheet">("tiles");
  const counts = countAnswers(answers);
  return (
    <>
      {/* what the three signs mean, with their numbers */}
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-5 rounded-sm bg-ink" /> {n(counts.answered)} {t("answered")}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-5 rounded-sm border-2 border-edge bg-card" /> {n(counts.left)} {t("notAnswered")}
        </li>
        <li className="flex items-center gap-1.5">
          <Flag className="size-4 fill-marker" aria-hidden /> {n(counts.marked)} {t("marked")}
        </li>
      </ul>
      {/* the mini exam of visitors has only the tiles */}
      {onChange && (
        <div className="mb-4">
          <Tabs label={t("palette")} value={view} onChange={setView} options={[["tiles", t("sheetNumbers")], ["sheet", t("sheetOmr")]]} />
        </div>
      )}
      {onChange && view === "sheet" && <AnswerSheet {...{ questions, answers, index, onGo, onChange }} />}
      {/* one button per question, as many in a row as fit */}
      {view === "tiles" && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
          {questions.map((q, i) => {
            const a = answers[q.position];
            // read aloud by screen readers, for example "7, answered, marked"
            const words = [a.selected ? t("answered") : t("notAnswered"), a.marked && t("marked"), i === index && t("current")].filter(Boolean);
            return (
              <button key={q.position} type="button" onClick={() => onGo(i)} aria-current={i === index || undefined} aria-label={`${n(q.position)}, ${words.join(", ")}`} className={cx("relative flex h-11 items-center justify-center rounded border-2 border-edge font-semibold tabular-nums", a.selected ? "bg-ink text-card" : "bg-card text-ink", i === index && "outline-4 outline-offset-1 outline-ring")}>
                {n(q.position)}
                {a.marked && <Flag className="absolute -top-1.5 -right-1.5 size-5 fill-marker text-black" aria-hidden />}
              </button>
            );
          })}
        </div>
      )}
      {/* quiet: the yellow button of the exam is "Next" */}
      <Button kind="quiet" className="mt-5 w-full" onClick={onSubmit}>
        {t("submit")}
      </Button>
    </>
  );
}
