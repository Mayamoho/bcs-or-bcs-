"use client";
// The exam. On a phone everything you tap is in the lower half, within reach of one thumb.
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff, Flag, Grid3x3, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { clock, countAnswers, type Answer } from "@/lib/exam";
import { ExamRunner } from "@/lib/examRunner";
import { useText } from "@/lib/i18n";
import { LETTERS, type ExamQuestion } from "@/lib/types";
import { Bubble, Button, cx, Dialog, LinkButton, Loading, useLetter } from "./ui";

export function ExamScreen({ id }: { id: string }) {
  const [runner] = useState(() => new ExamRunner(id));
  const state = useSyncExternalStore(runner.subscribe, runner.snapshot, runner.snapshot);
  const [index, setIndex] = useState(0); // which question is on the screen
  const [sheet, setSheet] = useState<"palette" | "submit" | null>(null); // which window is open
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

  if (state.phase === "missing")
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-20 text-center">
        <p>{t("examGone")}</p>
        <LinkButton href="/home">{t("home")}</LinkButton>
      </div>
    );
  if (!state.view || state.phase === "done" || state.phase === "loggedOut") return <Loading />;
  if (state.phase === "submitting")
    return (
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <LoaderCircle className="size-8 animate-spin text-print" aria-hidden />
        {state.timeUp && <p className="text-lg font-semibold">{t("timeUp")}</p>}
        {state.sync === "offline" && <p className="max-w-sm text-soft">{t("sendFail")}</p>}
      </div>
    );

  const { questions } = state.view;
  const question = questions[index];
  const answer = state.answers[question.position];
  const counts = countAnswers(state.answers);
  const go = (to: number) => {
    setIndex(Math.min(Math.max(to, 0), questions.length - 1));
    setSheet(null);
    window.scrollTo(0, 0);
  };
  const palette = <Palette questions={questions} answers={state.answers} index={index} onGo={go} onSubmit={() => setSheet("submit")} />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col lg:grid lg:grid-cols-[1fr_20rem] lg:gap-8 lg:px-6">
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 bg-white px-4 pt-3 pb-2">
          <div className="flex items-center justify-between gap-3">
            <Position now={index + 1} total={questions.length} />
            <SyncState sync={state.sync} />
            <Clock runner={runner} />
          </div>
          <Ticks questions={questions} answers={state.answers} index={index} />
        </header>

        <Question key={question.position} question={question} answer={answer} onChange={(change) => runner.change(question.position, change)} />

        <footer className="sticky bottom-0 grid grid-cols-[1fr_auto_1fr] gap-2 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button kind="quiet" disabled={index === 0} onClick={() => go(index - 1)}>
            {t("prev")}
          </Button>
          <Button kind="quiet" className="lg:hidden" aria-label={t("palette")} onClick={() => setSheet("palette")}>
            <Grid3x3 className="size-5" aria-hidden />
          </Button>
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

      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-l border-line py-4 pl-6 lg:block">
        <h2 className="mb-3">{t("palette")}</h2>
        {palette}
      </aside>

      {sheet === "palette" && (
        <Dialog title={t("palette")} onClose={() => setSheet(null)}>
          {palette}
        </Dialog>
      )}
      {sheet === "submit" && (
        <Dialog title={t("submitAsk")} onClose={() => setSheet(null)}>
          <p className="mb-5">{t("submitText", { left: counts.left, marked: counts.marked })}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button kind="quiet" onClick={() => setSheet(null)}>
              {t("keep")}
            </Button>
            <Button onClick={() => runner.submit()}>{t("submit")}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Position({ now, total }: { now: number; total: number }) {
  const { n } = useText();
  return (
    <p className="font-semibold tabular-nums">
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
function Clock({ runner }: { runner: ExamRunner }) {
  const { digits, t } = useText();
  const tick = useCallback((redraw: () => void) => {
    const timer = setInterval(redraw, 250);
    return () => clearInterval(timer);
  }, []);
  const seconds = useSyncExternalStore(tick, () => Math.ceil(runner.left() / 1000), () => 0);
  return (
    <p role="timer" aria-label={t("left")} className={cx("rounded-full px-3 py-1 text-lg font-bold tabular-nums", seconds <= 60 ? "bg-bad text-white" : "bg-sheet")}>
      {digits(clock(seconds * 1000))}
    </p>
  );
}

/** One small mark per question, like the timing marks on the edge of an answer sheet. */
function Ticks({ questions, answers, index }: { questions: ExamQuestion[]; answers: Record<number, Answer>; index: number }) {
  return (
    <div aria-hidden className="mt-2 flex h-3 items-end gap-px">
      {questions.map((q, i) => {
        const a = answers[q.position];
        return <span key={q.position} className={cx("flex-1 rounded-[1px]", i === index ? "h-3" : "h-1.5", a.marked ? "bg-flag" : a.selected ? "bg-ink" : i === index ? "bg-print" : "bg-line")} />;
      })}
    </div>
  );
}

/** One question with its four bubbles. */
function Question({ question, answer, onChange }: { question: ExamQuestion; answer: Answer; onChange: (change: Partial<Answer>) => void }) {
  const { t, subject } = useText();
  const letter = useLetter();
  return (
    <section className="flex flex-1 flex-col px-4 py-4">
      <p className="mb-1 text-sm text-soft">{subject(question)}</p>
      <h1 id="question" className="text-xl leading-snug font-semibold whitespace-pre-line font-stretch-100% sm:text-2xl">
        {question.body}
      </h1>
      {/* the options sit at the bottom of a phone, near the thumb */}
      <div role="radiogroup" aria-labelledby="question" className="mt-auto grid gap-2.5 pt-8 lg:mt-0 lg:max-w-2xl">
        {LETTERS.map((l) => {
          const chosen = answer.selected === l;
          return (
            <label key={l} className={cx("flex min-h-14 cursor-pointer items-center gap-3 rounded-full border py-2 pr-5 pl-2.5 text-lg leading-snug has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-print", chosen ? "border-ink bg-ink/5 font-semibold" : "border-line active:bg-sheet")}>
              <input type="radio" name={`q${question.position}`} className="sr-only" checked={chosen} onChange={() => onChange({ selected: l })} />
              <Bubble tone={chosen ? "ink" : "empty"}>{letter(l)}</Bubble>
              <span className="min-w-0 break-words">{question.options[l]}</span>
            </label>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 lg:max-w-2xl">
        <Toggle on={answer.marked} onClick={() => onChange({ marked: !answer.marked })}>
          <Flag className={cx("size-4", answer.marked && "fill-flag")} aria-hidden />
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
    </section>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-medium", on ? "border-ink bg-sheet" : "border-ink/25")}>
      {children}
    </button>
  );
}

/** All questions as bubbles, with their state. */
function Palette({ questions, answers, index, onGo, onSubmit }: { questions: ExamQuestion[]; answers: Record<number, Answer>; index: number; onGo: (i: number) => void; onSubmit: () => void }) {
  const { t, n } = useText();
  const counts = countAnswers(answers);
  return (
    <>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="flex items-center gap-1.5">
          <Bubble tone="ink" size="size-4" /> {n(counts.answered)} {t("answered")}
        </li>
        <li className="flex items-center gap-1.5">
          <Bubble size="size-4" /> {n(counts.left)} {t("notAnswered")}
        </li>
        <li className="flex items-center gap-1.5">
          <Flag className="size-4 fill-flag" aria-hidden /> {n(counts.marked)} {t("marked")}
        </li>
      </ul>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
        {questions.map((q, i) => {
          const a = answers[q.position];
          const words = [a.selected ? t("answered") : t("notAnswered"), a.marked && t("marked"), i === index && t("current")].filter(Boolean);
          return (
            <button key={q.position} type="button" onClick={() => onGo(i)} aria-current={i === index || undefined} aria-label={`${n(q.position)}, ${words.join(", ")}`} className="relative flex h-11 items-center justify-center">
              <Bubble tone={a.selected ? "ink" : "empty"} size="size-10" className={cx("tabular-nums", i === index && "ring-3 ring-print/50 ring-offset-1")}>
                {n(q.position)}
              </Bubble>
              {a.marked && <Flag className="absolute top-0 right-0 size-4 fill-flag" aria-hidden />}
            </button>
          );
        })}
      </div>
      <Button className="mt-5 w-full" onClick={onSubmit}>
        {t("submit")}
      </Button>
    </>
  );
}
