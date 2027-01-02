"use client";
// The Coach: the goal, the work for today, questions to the coach, habits, a plan for seven days, and weak subjects.
import { useMutation } from "@tanstack/react-query";
import { Archive, BookOpen, ChevronDown, Clock, Dumbbell, ExternalLink, Eye, Layers, ListChecks, ScrollText, Zap } from "lucide-react";
import { useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { loadPlan, savePlan, type SavedPlan } from "@/lib/plan";
import { books } from "@/lib/lessons";
import { reading, resourceTitle, syllabus } from "@/lib/reading";
import { useMe, useSubjects, useSubscription } from "@/lib/session";
import type { AiAnswer, Finding, Step, Strategy } from "@/lib/types";
import { AskCoach } from "./ask-coach";
import { Meter } from "./bars";
import { GoalForm } from "./goal-form";
import { GuessLab } from "./guess-lab";
import { Missions } from "./missions";
import { StartButton } from "./start";
import { Button, cx, FormError, LinkButton, Load, percent, ProLock } from "./ui";

/** The page of the AI Coach. */
export function CoachPage() {
  const { t, lang } = useText();
  const plan = useSubscription();
  const me = useMe();
  const [newGoal, setNewGoal] = useState(false); // changed after the plan was made
  return (
    <>
      <h1>{t("coachTitle")}</h1>
      <div className="mt-4 grid grid-cols-1 gap-8">
        <section className="box p-5">
          <h2>{t("coachStart")}</h2>
          <p className="mt-1 max-w-prose text-soft">{t("coachTip")}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <LinkButton kind="quiet" href="/search?read=1">{t("studyNow")}</LinkButton>
            <a href={syllabus} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-link underline">
              {lang === "bn" ? "৫০তম বিসিএস প্রিলিমিনারির সিলেবাস (PDF)" : "50th BCS preliminary syllabus (PDF)"} <ExternalLink aria-hidden className="size-4" />
            </a>
            {plan.data?.is_pro && (
              <>
                <a href="#plan" className="inline-flex min-h-11 items-center font-medium text-link underline">{t("coachPlan")}</a>
                <a href="#ask" className="inline-flex min-h-11 items-center font-medium text-link underline">{t("coachAsk")}</a>
              </>
            )}
          </div>
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <Missions lead />
          {me.data && <GoalForm user={me.data} onSaved={() => setNewGoal(true)} />}
        </div>
        <Load query={plan}>
          {(p) =>
            // Free learners read what Pro adds
            !p.is_pro ? (
              <ProLock text={t("lockCoach")} />
            ) : (
              <>
                <div id="ask" className="scroll-mt-4"><AskCoach /></div>
                {/* one plan per person and language */}
                {me.data && <Week key={`${me.data.id}-${lang}`} user={me.data.id} newGoal={newGoal} onMade={() => setNewGoal(false)} />}
              </>
            )
          }
        </Load>
        <section>
          <h2 className="mb-2 text-3xl">{t("whyGuess")}</h2>
          <GuessLab />
        </section>
      </div>
    </>
  );
}

/** Asks for a plan, keeps it on this device and shows it. */
function Week({ user, newGoal, onMade }: { user: string; newGoal: boolean; onMade: () => void }) {
  const { t, lang } = useText();
  const [saved, setSaved] = useState<SavedPlan | null>(() => loadPlan(user, lang));
  const keep = (next: SavedPlan) => {
    savePlan(user, lang, next);
    setSaved(next);
  };
  const make = useMutation({
    mutationFn: () => api<AiAnswer<Strategy>>("/ai/study-strategy", "POST", { language: lang }),
    onSuccess: (answer) => {
      keep({ answer, made: new Date().toISOString(), done: [] });
      onMade();
    },
  });
  // the learner has answered too few questions for a plan
  const noData = make.error instanceof ApiError && make.error.code === "NOT_ENOUGH_DATA";
  const toggle = (day: number) => saved && keep({ ...saved, done: saved.done.includes(day) ? saved.done.filter((d) => d !== day) : [...saved.done, day] });
  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <h2 id="plan" className="scroll-mt-4 text-3xl">{t("weekPlan")}</h2>
        <p className="mt-1 mb-4 max-w-prose text-soft">{t("coachIntro")}</p>
        {noData ? (
          <div className="grid justify-items-start gap-4">
            <p>{t("needData")}</p>
            <LinkButton href="/home">{t("takeExam")}</LinkButton>
          </div>
        ) : (
          <>
            {saved && newGoal && <p className="mb-3 font-medium">{t("goalChanged")}</p>}
            <Button kind={saved && !newGoal ? "quiet" : "main"} busy={make.isPending} onClick={() => make.mutate()}>
              {t(make.isPending ? "explaining" : saved ? "newPlan" : "makePlan")}
            </Button>
            <div className="mt-3 empty:hidden">
              <FormError error={make.error} />
            </div>
          </>
        )}
        {saved && <Letter plan={saved} />}
      </section>
      {saved && <Days key={saved.made} plan={saved} onToggle={toggle} />}
      {saved && <Findings items={saved.answer.content.findings} />}
      {saved && <Weaknesses strategy={saved.answer.content} />}
    </div>
  );
}

/** The letter of the coach: where the learner stands and what to do first. */
function Letter({ plan }: { plan: SavedPlan }) {
  const { t, n, date } = useText();
  const s = plan.answer.content;
  return (
    <div aria-live="polite" className="box mt-6 overflow-hidden">
      <div className="on-deep bg-deep p-5 text-ink sm:p-6">
        <p className="max-w-prose font-head text-2xl leading-snug font-bold">{s.headline}</p>
        <p className="mt-3 max-w-prose text-lg whitespace-pre-line">{s.note}</p>
        <Meter share={s.goal.now / s.goal.target} label={s.goal.text} className="mt-4 h-6!" />
        <p className="mt-1 flex justify-between gap-4">
          <span>
            {t("planNow")}: <b>{n(Math.round(s.goal.now))}</b>
          </span>
          <span>
            {t("wantMarks")}: <b>{n(s.goal.target)}</b>
          </span>
        </p>
        <p className="mt-3 text-sm text-soft">
          {t("planMade", { d: date(plan.made) })}. {t(plan.answer.origin === "gemini" ? "byGemini" : "byCoach")}
        </p>
      </div>
    </div>
  );
}

/** The colour of each level. The word is always there, too. */
const levels = { good: "bg-hit text-black", watch: "bg-sheet", bad: "bg-miss text-black" };

/** Habits that win or lose marks, each with its number and what to do. */
function Findings({ items }: { items: Finding[] }) {
  const { t } = useText();
  return (
    <section>
      <h2 className="text-3xl">{t("findingsTitle")}</h2>
      <p className="mt-1 mb-4 max-w-prose text-soft">{t("findingsText")}</p>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((f) => (
          <li key={f.key} className="box flex flex-col p-4 sm:p-5">
            <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-semibold">{f.title}</span>
              <span className={cx("rounded border-2 border-edge px-2 text-sm font-semibold", levels[f.level])}>{t(`lv_${f.level}`)}</span>
            </p>
            <p className="mt-1 font-head text-3xl leading-tight font-extrabold tabular-nums">{f.value}</p>
            <p className="mt-1 text-soft">{f.detail}</p>
            <p className="mt-2 border-t-2 border-line pt-2 font-medium">{f.action}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The seven days with real weekdays. The first open day is unfolded. */
function Days({ plan, onToggle }: { plan: SavedPlan; onToggle: (day: number) => void }) {
  const { t, lang, n } = useText();
  const s = plan.answer.content;
  const label = t("dayDone", { a: plan.done.length });
  const [open, setOpen] = useState(() => s.daily_plan.find((d) => !plan.done.includes(d.day))?.day ?? 1);
  const weekday = (day: number) => new Date(Date.parse(plan.made) + (day - 1) * 86_400_000).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", timeZone: "Asia/Dhaka" });
  return (
    <section>
      <h2 className="text-3xl">{t("plan7")}</h2>
      <div className="mt-2 flex items-center gap-3">
        <Meter share={plan.done.length / 7} label={label} />
        <span className="shrink-0 text-sm text-soft">{label}</span>
      </div>
      <ol className="mt-5">
        {s.daily_plan.map((d) => {
          const done = plan.done.includes(d.day);
          const shown = open === d.day;
          return (
            <li key={d.day} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
              {/* the line of the week: one tile per day */}
              <div className="flex flex-col items-center">
                <span className={cx("flex size-11 items-center justify-center rounded border-3 border-edge font-head text-2xl font-extrabold text-black", done ? "bg-hit" : "bg-white")}>{n(d.day)}</span>
                {d.day < 7 && <span className="w-1 flex-1 bg-edge" />}
              </div>
              <div className="min-w-0 pb-6">
                <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? 0 : d.day)} className="flex w-full items-center justify-between gap-3 text-left">
                  <span>
                    <span className="block text-sm text-soft">
                      {weekday(d.day)}, {t("dayMinutes", { n: d.steps.reduce((sum, x) => sum + x.minutes, 0) })}
                    </span>
                    <span className="block font-head text-xl leading-tight font-extrabold">{[d.focus, d.topic].filter(Boolean).join(": ")}</span>
                  </span>
                  <ChevronDown className={cx("size-6 shrink-0 transition-transform", shown && "rotate-180")} aria-hidden />
                </button>
                {shown && (
                  <>
                    <p className="mt-1 max-w-prose">{d.task}</p>
                    <ul className="box mt-3 mb-4 divide-y-2 divide-line">
                      {d.steps.map((x, i) => (
                        <StepRow key={i} step={x} />
                      ))}
                    </ul>
                  </>
                )}
                <label className="inline-flex min-h-12 cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={done} onChange={() => onToggle(d.day)} className="check" />
                  {t("tick")}
                </label>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const stepIcons = { read: BookOpen, cards: Layers, practice: Dumbbell, vault: Archive, past: ScrollText, run: Zap, mock: ListChecks, review: Eye };

/** One part of a day: minutes, what to do, and a button when the app can start it. */
function StepRow({ step: x }: { step: Step }) {
  const { t } = useText();
  const Icon = stepIcons[x.kind] ?? Clock;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3.5 sm:px-4">
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        <Icon className="mt-0.5 size-6 shrink-0 text-link" aria-hidden />
        <p>
          <b className="font-semibold whitespace-nowrap">{t("dayMinutes", { n: x.minutes })}</b>
          <span className="block">{x.text}</span>
        </p>
      </div>
      {x.kind === "read" ? (
        <LinkButton kind="quiet" href={x.subject_id ? `/search?subject=${x.subject_id}${x.topic_id ? "&topic=" + x.topic_id : ""}` : "/search?read=1"}>
          {t("studySubject")}
        </LinkButton>
      ) : x.kind === "cards" ? (
        <LinkButton kind="quiet" href={`/play/cards${x.subject_id ? `?subject=${x.subject_id}` : "?from=mistakes"}`}>
          {t("openCards")}
        </LinkButton>
      ) : (
        x.mode && (
          <StartButton kind="quiet" body={{ mode: x.mode, ...(x.topic_id ? { topic_id: x.topic_id } : x.subject_id ? { subject_id: x.subject_id } : {}) }}>
            {t("start")}
          </StartButton>
        )
      )}
    </li>
  );
}

/** Weak subjects with their numbers, advice, books and free pages. Then strengths and the exam day. */
function Weaknesses({ strategy: s }: { strategy: Strategy }) {
  const { t, n, lang } = useText();
  const subjects = useSubjects().data;
  return (
    <>
      <section>
        <h2 className="text-3xl">{t("weak")}</h2>
        <p className="mt-1 mb-4 max-w-prose text-soft">{t("shelfText")}</p>
        <ul className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          {s.weaknesses.map((w) => {
            const name = subjects?.find((x) => x.id === w.subject_id)?.name ?? "";
            const shelf = reading[name];
            return (
              <li key={w.title} className="box grid content-start gap-3 p-5">
                <div>
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-head text-xl font-bold">{w.title}</span>
                    <span className="shrink-0 font-head text-2xl font-extrabold tabular-nums">{n(percent(w.accuracy ?? 0))}%</span>
                  </p>
                  <Meter share={w.accuracy ?? 0} label={t("accuracy", { n: percent(w.accuracy ?? 0) })} className="mt-1" />
                </div>
                <p className="max-w-prose">{w.detail}</p>
                <LinkButton kind="quiet" href={`/search?subject=${w.subject_id}`}>{t("studySubject")}</LinkButton>
                {w.topics.length > 0 && (
                  <div>
                    <p className="font-semibold">{t("weakTopics")}</p>
                    <ul className="mt-1 divide-y-2 divide-line">
                      {w.topics.map((x) => (
                        <li key={x.topic_id} className="flex items-baseline justify-between gap-3 py-1">
                          <a className="text-link underline" href={`/search?subject=${w.subject_id}&topic=${x.topic_id}`}>{x.name}</a>
                          <span className="shrink-0 font-semibold">{t("met", { a: x.right, b: x.total })}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-semibold">{t("howTo")}</p>
                  <p>{w.method}</p>
                </div>
                <p className="font-semibold text-good">{t("gainNote", { n: w.gain })}</p>
                {shelf && (
                  <div className="rounded border-2 border-edge bg-sheet p-4">
                    <p className="flex items-center gap-2 font-semibold">
                      <BookOpen className="size-5 text-link" aria-hidden /> {t("shelfTitle")}
                    </p>
                    {books[name] && <a className="inline-flex min-h-11 items-center font-semibold text-link underline" target="_blank" rel="noopener noreferrer" href={`/study/${books[name].slug}.pdf`}>{books[name].title} (PDF)</a>}
                    <ul lang="bn" className="mt-1 grid gap-0.5">
                      {shelf.books.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm text-soft">{t("freeLinks")}</p>
                    <ul className="grid">
                      {shelf.pages.map((p) => (
                        <li key={p.url}>
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium text-link underline decoration-2 underline-offset-4">
                            <ExternalLink className="size-4 shrink-0" aria-hidden /> {resourceTitle(p, lang)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <StartButton body={{ mode: "daily_practice", ...(w.subject_id && { subject_id: w.subject_id }) }}>{t("practise")}</StartButton>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        {/* strong subjects, if there are any */}
        {s.strengths.length > 0 && (
          <section>
            <h2 className="mb-2 text-3xl">{t("strong")}</h2>
            <ul className="flex flex-wrap gap-2">
              {s.strengths.map((x) => (
                <li key={x} className="rounded border-2 border-edge bg-hit px-3 py-1.5 font-semibold text-black">
                  {x}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="mb-2 text-3xl">{t("examDay")}</h2>
          <p className="max-w-prose">{s.exam_tactic}</p>
        </section>
      </div>
    </>
  );
}
