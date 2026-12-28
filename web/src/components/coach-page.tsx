"use client";
// The Coach: the work for today, a plan for seven days, weak subjects with books, and the exam day.
import { useMutation } from "@tanstack/react-query";
import { BookOpen, ExternalLink } from "lucide-react";
import { useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { loadPlan, savePlan, type SavedPlan } from "@/lib/plan";
import { reading } from "@/lib/reading";
import { useMe, useSubjects, useSubscription } from "@/lib/session";
import type { AiAnswer, Strategy } from "@/lib/types";
import { Meter } from "./bars";
import { GuessLab } from "./guess-lab";
import { Missions } from "./missions";
import { StartButton } from "./start";
import { Button, cx, FormError, LinkButton, Load, percent, ProLock } from "./ui";

/** The page of the AI Coach. */
export function CoachPage() {
  const { t, lang } = useText();
  const plan = useSubscription();
  const me = useMe();
  return (
    <>
      <h1>{t("coachTitle")}</h1>
      <div className="mt-4 grid gap-12">
        <Missions />
        <Load query={plan}>
          {(p) =>
            // Free learners read what Pro adds
            !p.is_pro ? <ProLock text={t("lockCoach")} /> : me.data && <Week key={`${me.data.id}-${lang}`} user={me.data.id} /> // one plan per person and language
          }
        </Load>
        <section>
          <h2 className="mb-2 text-2xl">{t("whyGuess")}</h2>
          <GuessLab />
        </section>
      </div>
    </>
  );
}

/** Asks for a plan, keeps it on this device and shows it. */
function Week({ user }: { user: string }) {
  const { t, lang } = useText();
  const [saved, setSaved] = useState<SavedPlan | null>(() => loadPlan(user, lang));
  const keep = (next: SavedPlan) => {
    savePlan(user, lang, next);
    setSaved(next);
  };
  const make = useMutation({
    mutationFn: () => api<AiAnswer<Strategy>>("/ai/study-strategy", "POST", { language: lang }),
    onSuccess: (answer) => keep({ answer, made: new Date().toISOString(), done: [] }),
  });
  // the learner has answered too few questions for a plan
  const noData = make.error instanceof ApiError && make.error.code === "NOT_ENOUGH_DATA";
  const toggle = (day: number) => saved && keep({ ...saved, done: saved.done.includes(day) ? saved.done.filter((d) => d !== day) : [...saved.done, day] });
  return (
    <div className="grid gap-12">
      <section>
        <h2 className="text-2xl">{t("weekPlan")}</h2>
        <p className="mt-1 mb-4 max-w-prose text-soft">{t("coachIntro")}</p>
        {noData ? (
          <div className="grid justify-items-start gap-4">
            <p>{t("needData")}</p>
            <LinkButton href="/home">{t("takeExam")}</LinkButton>
          </div>
        ) : (
          <>
            <Button kind={saved ? "quiet" : "main"} busy={make.isPending} onClick={() => make.mutate()}>
              {t(make.isPending ? "explaining" : saved ? "newPlan" : "makePlan")}
            </Button>
            <div className="mt-3 empty:hidden">
              <FormError error={make.error} />
            </div>
          </>
        )}
        {saved && <Days plan={saved} onToggle={toggle} />}
      </section>
      {saved && <Weaknesses strategy={saved.answer.content} />}
    </div>
  );
}

/** The seven days with real weekdays. A day can be started and ticked off. */
function Days({ plan, onToggle }: { plan: SavedPlan; onToggle: (day: number) => void }) {
  const { t, date, lang, n } = useText();
  const s = plan.answer.content;
  const share = plan.done.length / 7;
  const label = t("dayDone", { a: plan.done.length });
  const weekday = (day: number) => new Date(Date.parse(plan.made) + (day - 1) * 86_400_000).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", timeZone: "Asia/Dhaka" });
  return (
    <div aria-live="polite" className="mt-6">
      <div className="overflow-hidden rounded-xl bg-deep text-white">
        <div className="p-5 sm:p-6">
          <p className="max-w-prose text-2xl leading-snug font-semibold font-stretch-[90%]">{s.headline}</p>
          <div className="mt-4 flex items-center gap-3">
            <Meter share={share} label={label} className="h-3! bg-white/25! [&>span]:bg-gold" />
            <span className="shrink-0 text-sm">{label}</span>
          </div>
          <p className="mt-2 text-sm text-white/90">
            {t("planMade", { d: date(plan.made) })}. {t(plan.answer.origin === "gemini" ? "byGemini" : "byCoach")}
          </p>
        </div>
        <div aria-hidden className="jamdani-dark mb-2" />
      </div>
      <ol className="mt-4">
        {s.daily_plan.map((d) => {
          const done = plan.done.includes(d.day);
          return (
            <li key={d.day} className="grid grid-cols-[auto_1fr] gap-x-4">
              {/* the line of the week: one tile per day */}
              <div className="flex flex-col items-center">
                <span className={cx("flex size-11 items-center justify-center rounded-lg font-sign text-2xl", done ? "bg-desh text-white" : "bg-gold-tint text-deep")}>{n(d.day)}</span>
                {d.day < 7 && <span className={cx("w-1 flex-1", done ? "bg-desh" : "bg-gold-tint")} />}
              </div>
              <div className="min-w-0 pb-6">
                <p className="text-sm text-soft">{weekday(d.day)}</p>
                <h3 className="text-lg">{d.focus}</h3>
                <p className="mt-0.5 max-w-prose">{d.task}</p>
                <div className="mt-2 flex flex-wrap items-start gap-3">
                  {!!d.mode && !done && (
                    <StartButton kind="quiet" body={{ mode: d.mode, ...(d.subject_id && { subject_id: d.subject_id }) }}>
                      {t("start")}
                    </StartButton>
                  )}
                  <label className="inline-flex min-h-12 cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={done} onChange={() => onToggle(d.day)} className="size-5 accent-desh" />
                    {t("tick")}
                  </label>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Weak subjects with their numbers, advice, books and free pages. Then strengths and the exam day. */
function Weaknesses({ strategy: s }: { strategy: Strategy }) {
  const { t, n } = useText();
  const subjects = useSubjects().data;
  return (
    <>
      <section>
        <h2 className="text-2xl">{t("weak")}</h2>
        <p className="mt-1 mb-4 max-w-prose text-soft">{t("shelfText")}</p>
        <ul className="grid gap-4 lg:grid-cols-2">
          {s.weaknesses.map((w) => {
            const shelf = reading[subjects?.find((x) => x.id === w.subject_id)?.name ?? ""];
            return (
              <li key={w.title} className="grid content-start gap-3 rounded-xl border border-line p-5">
                <div>
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-semibold">{w.title}</span>
                    <span className="shrink-0 tabular-nums">{n(percent(w.accuracy ?? 0))}%</span>
                  </p>
                  <Meter share={w.accuracy ?? 0} label={t("accuracy", { n: percent(w.accuracy ?? 0) })} className="mt-1" />
                </div>
                <p className="max-w-prose">{w.detail}</p>
                {shelf && (
                  <div className="rounded-lg bg-sheet p-4">
                    <p className="flex items-center gap-2 font-semibold">
                      <BookOpen className="size-5 text-desh" aria-hidden /> {t("shelfTitle")}
                    </p>
                    <ul lang="bn" className="mt-1 grid gap-0.5">
                      {shelf.books.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm text-soft">{t("freeLinks")}</p>
                    <ul className="grid">
                      {shelf.pages.map((p) => (
                        <li key={p.url}>
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium text-desh underline underline-offset-4">
                            <ExternalLink className="size-4 shrink-0" aria-hidden /> {p.title}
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
      <div className="grid gap-12 lg:grid-cols-2">
        {/* strong subjects, if there are any */}
        {s.strengths.length > 0 && (
          <section>
            <h2 className="mb-2 text-2xl">{t("strong")}</h2>
            <ul className="flex flex-wrap gap-2">
              {s.strengths.map((x) => (
                <li key={x} className="rounded-lg bg-good-tint px-3 py-1.5 font-medium text-good">
                  {x}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="mb-2 text-2xl">{t("examDay")}</h2>
          <p className="max-w-prose">{s.exam_tactic}</p>
        </section>
      </div>
    </>
  );
}
