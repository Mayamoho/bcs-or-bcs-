"use client";
// A small exam without an account: ten questions, one from each subject, five minutes.
// It uses the same question screen as the real exam. The server marks it and stores nothing.
import { useMutation, useQuery } from "@tanstack/react-query";
import { Grid3x3 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useStay } from "@/lib/back";
import { countAnswers, timeLeft, type Answer } from "@/lib/exam";
import { useText } from "@/lib/i18n";
import type { DemoQuestion, DemoResult, ExamQuestion, ReviewItem } from "@/lib/types";
import { Clock, LeaveDialog, Palette, Position, Question, Ticks } from "./exam-screen";
import { Sheet } from "./result-view";
import { ReviewCard } from "./review-card";
import { PublicHeader } from "./shell";
import { Button, cx, Dialog, FormError, LinkButton, Load } from "./ui";

const minutes = 5;

/** Loads ten questions. "Ten other questions" loads new ones and starts again. */
export function MiniExam() {
  const query = useQuery({
    queryKey: ["demo"],
    queryFn: async () => {
      const { questions } = await api<{ questions: DemoQuestion[] }>("/demo/questions");
      // the shape that the question screen of the real exam expects
      return questions.map((q, i): ExamQuestion => ({ ...q, bcs_no: 0, position: i + 1, selected_option: null, is_marked: false, is_guess: false }));
    },
    staleTime: Infinity, // never swap the questions during the exam
    gcTime: 0, // but forget them when the visitor leaves
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PublicHeader />
      <Load query={query}>{(questions) => <Run key={questions[0].id + questions[1].id} questions={questions} onAgain={() => void query.refetch()} />}</Load>
    </>
  );
}

/** One exam from the first question to the marked sheet. */
function Run({ questions, onAgain }: { questions: ExamQuestion[]; onAgain: () => void }) {
  const { t } = useText();
  const [answers, setAnswers] = useState<Record<number, Answer>>(() => Object.fromEntries(questions.map((q) => [q.position, { selected: null, marked: false, guess: false }])));
  const [index, setIndex] = useState(0); // which question is on the screen
  const [sheet, setSheet] = useState<"palette" | "submit" | "leave" | null>(null); // which window is open
  // performance.now() ignores changes of the phone's clock, like in the real exam
  const [clock] = useState(() => {
    const deadline = performance.now() + minutes * 60_000;
    return { left: () => timeLeft(deadline, performance.now()) };
  });
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: (given: Record<number, Answer>) => api<DemoResult>("/demo/check", "POST", { answers: questions.map((q) => ({ id: q.id, selected_option: given[q.position].selected })) }),
    onSuccess: () => window.scrollTo(0, 0),
  });

  // The exam submits itself when the time is over.
  useEffect(() => {
    if (data) return;
    const timer = setTimeout(() => mutate(answers), clock.left());
    return () => clearTimeout(timer);
  }, [answers, clock, data, mutate]);

  // Nothing of this exam is stored, so Back asks first, as soon as there is an answer to lose.
  const started = Object.values(answers).some((a) => a.selected || a.marked);
  const leave = useStay(started && !data, () => setSheet(sheet ? null : "leave"));

  if (data) return <Marked questions={questions} answers={answers} result={data} onAgain={onAgain} />;

  const question = questions[index];
  const counts = countAnswers(answers);
  const go = (to: number) => {
    setIndex(to);
    setSheet(null);
  };
  const change = (part: Partial<Answer>) => {
    const next = { ...answers[question.position], ...part };
    if (!next.selected) next.guess = false; // an empty answer cannot be a guess
    setAnswers({ ...answers, [question.position]: next });
  };
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-7.5rem)] max-w-2xl flex-col">
      <h1 className="sr-only">{t("miniTitle")}</h1>
      <div className="px-4 pt-2 pb-2">
        <div className="flex items-center justify-between gap-3">
          <Position now={index + 1} total={questions.length} />
          <Clock runner={clock} />
        </div>
        <Ticks questions={questions} answers={answers} index={index} />
      </div>
      <Question key={question.position} question={question} answer={answers[question.position]} onChange={change} />
      <div className="px-4">
        <FormError error={error} />
      </div>
      <footer className="sticky bottom-0 grid grid-cols-[1fr_auto_1fr] gap-2 border-t-3 border-edge bg-paper px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <Button kind="quiet" disabled={index === 0} onClick={() => go(index - 1)}>
          {t("prev")}
        </Button>
        <Button kind="quiet" aria-label={t("palette")} onClick={() => setSheet("palette")}>
          <Grid3x3 className="size-5" aria-hidden />
        </Button>
        {index < questions.length - 1 ? <Button onClick={() => go(index + 1)}>{t("next")}</Button> : <Button onClick={() => setSheet("submit")}>{t("submit")}</Button>}
      </footer>
      {sheet === "palette" && (
        <Dialog title={t("palette")} onClose={() => setSheet(null)}>
          <Palette questions={questions} answers={answers} index={index} onGo={go} onSubmit={() => setSheet("submit")} />
        </Dialog>
      )}
      {sheet === "submit" && (
        <Dialog title={t("submitAsk")} onClose={() => setSheet(null)}>
          <p className="mb-5">{t("submitText", { left: counts.left, marked: counts.marked })}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button kind="quiet" onClick={() => setSheet(null)}>
              {t("keep")}
            </Button>
            <Button busy={isPending} onClick={() => mutate(answers)}>
              {t("submit")}
            </Button>
          </div>
        </Dialog>
      )}
      {sheet === "leave" && <LeaveDialog text={t("leaveMini")} onStay={() => setSheet(null)} onLeave={leave} />}
    </main>
  );
}

/** The marked sheet with every explanation, and what an account would add. */
function Marked({ questions, answers, result: r, onAgain }: { questions: ExamQuestion[]; answers: Record<number, Answer>; result: DemoResult; onAgain: () => void }) {
  const { t, n } = useText();
  const missed = r.wrong + r.skipped;
  // the shape that the cards of the real result page expect
  const review = questions.map((q, i): ReviewItem => {
    const a = answers[q.position];
    return { ...q, question_id: q.id, subject_id: 0, topic: "", topic_bn: "", topic_id: 0, source: "", selected_option: a.selected, is_marked: a.marked, is_guess: a.guess, correct_option: r.items[i].correct_option, explanation: r.items[i].explanation };
  });
  // Guess Coach in small: marks won or lost with the answers flagged as guesses
  const guesses = review.filter((x) => x.is_guess);
  const net = guesses.reduce((sum, x) => sum + (x.selected_option === x.correct_option ? 1 : -0.5), 0);
  return (
    <main className="mx-auto max-w-2xl px-4 pt-4 pb-16">
      <p className="text-soft">{t("miniTitle")}</p>
      <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="text-7xl leading-none tabular-nums">{n(r.score)}</span>
        <span className="text-2xl font-medium text-soft">/ {n(r.full_marks)}</span>
        <span className={cx("rounded border-3 border-edge px-3 text-2xl leading-normal text-black", r.passed ? "bg-hit" : "bg-miss")}>
          {n(r.percentage)}%, {t(r.passed ? "passed" : "failed").toLowerCase()}
        </span>
      </h1>
      <p className="mt-2 text-soft">
        {n(r.correct)} {t("correct")}, {n(r.wrong)} {t("wrong")}, {n(r.skipped)} {t("skipped")}
      </p>
      {guesses.length > 0 && <p className="mt-2 font-medium">{t("gNet", { n: guesses.length, m: (net > 0 ? "+" : net < 0 ? "−" : "") + n(Math.abs(net)) })}</p>}
      <Sheet review={review} onPick={(x) => document.getElementById(`q${x.position}`)?.scrollIntoView({ block: "start" })} />
      <section className="box on-deep mt-6 bg-deep p-5 text-ink">
        <p className="font-head text-xl leading-snug font-bold">{missed > 0 ? t("miniMissed", { n: missed }) : t("miniPerfect")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <LinkButton href="/register">{t("register")}</LinkButton>
          <Button kind="quiet" onClick={onAgain}>
            {t("miniAgain")}
          </Button>
        </div>
      </section>
      <h2 className="mt-9 mb-4">{t("review")}</h2>
      <ol className="grid gap-6">
        {review.map((x, i) => (
          <li key={x.position} id={`q${x.position}`} className="scroll-mt-4">
            <ReviewCard item={x} attemptId="" isPro={false} forAdmin />
            {/* the everyday example that Pro learners get from the coach */}
            <p className="mt-3 rounded border-2 border-edge bg-marker-tint px-4 py-3">
              <b className="text-link">{t("simply")}: </b>
              {r.items[i].simple_example}
            </p>
          </li>
        ))}
      </ol>
    </main>
  );
}
