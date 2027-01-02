"use client";
// Home: start an exam with one tap, or continue the running one.
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Flame, Layers, LibraryBig, Link2, SlidersHorizontal, Swords, Timer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import { useCards, useExams, useMe, useStreak, useSubjects, useSubscription } from "@/lib/session";
import type { ModeStatus, Overview } from "@/lib/types";
import { Go, WeekStrip } from "./blocks";
import { BoardPeek } from "./board-page";
import { Saying, Today } from "./deshi";
import { ExamList } from "./exam-list";
import { Missions } from "./missions";

import { useStart } from "./start";
import { Button, cx, FormError, LinkButton, Load, Select } from "./ui";

/** Morning, afternoon or evening in Dhaka. */
function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Dhaka" }).format(new Date()));
  return hour >= 4 && hour < 12 ? "goodMorning" : hour >= 12 && hour < 17 ? "goodNoon" : "goodEvening";
}

/** The start page of a learner. */
export function HomePage() {
  const text = useText();
  const { t } = text;
  // Four requests run side by side. Each part of the page appears as soon as its data is here.
  const me = useMe();
  const exams = useExams();
  const plan = useSubscription();
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/analytics/overview") });
  return (
    <>
      <div className="grid items-end gap-4 lg:grid-cols-[1fr_1.1fr] lg:gap-8">
        <div>
          <Today />
          {/* greets with the first name only, by the time in Dhaka */}
          <h1 className="mt-1">{t(greeting(), { name: me.data?.name.split(" ")[0] ?? "" })}</h1>
          <p className="mt-1 text-soft">
            {t("target", { n: text.ordinal(me.data?.target_bcs ?? 0) })}
            {plan.data && <span className="ml-3 rounded border-2 border-edge bg-card px-2.5 py-0.5 text-sm font-semibold text-ink">{t(plan.data.is_pro ? "pro" : "free")}</span>}
          </p>
        </div>
        <StreakCard />
      </div>
      <Link href="/search?read=1" className="box mt-5 flex items-center gap-4 p-4 hover:bg-sheet">
        <BookOpen className="size-7 shrink-0 text-link" aria-hidden />
        <span className="flex-1">
          <b className="block text-lg">{t("studyNow")}</b>
          <span className="text-sm text-soft">{t("studyLead")}</span>
        </span>
        <Go />
      </Link>
      <Link href="/study" className="inline-flex min-h-11 items-center gap-2 font-semibold text-link underline underline-offset-4">
        {text.lang === "bn" ? "অধ্যায় ধরে পড়ুন · ১০ বিষয়ের বাংলা নোট ও পিডিএফ" : "Study by topic · Bangla notes and PDFs for 10 subjects"}
      </Link>
      <Load query={exams}>
        {(list) => {
          // Keep unfinished exams above new starts, even on a narrow screen.
          const options = [
            ["quick_run", "quickPitch"],
            ["daily_practice", "practicePitch"],
            ["full_mock", "mockPitch"],
            ["model_test", "modelPitch"],
          ] as const;
          const panels = options.flatMap(([id, key]) => {
            const mode = list.find((m) => m.mode === id);
            return mode ? [{ mode, pitch: t(key) }] : [];
          });
          panels.sort((a, b) => Number(!!b.mode.running_attempt_id) - Number(!!a.mode.running_attempt_id));
          const otherExams = list.filter((m) => m.running_attempt_id && !panels.some((panel) => panel.mode.mode === m.mode));
          return (
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {otherExams.map((m) => (
                <Link key={m.mode} href={`/exam/${m.running_attempt_id}`} className="box flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-sheet lg:col-span-2">
                  <b>{text.mode(m.mode)}</b>
                  <span className="font-medium text-link underline underline-offset-4">{t("continue")}</span>
                </Link>
              ))}
              {panels.map(({ mode, pitch }, i) => (
                <ModePanel key={mode.mode} mode={mode} pitch={pitch} hero={i === 0} withSubject={mode.mode === "daily_practice"} />
              ))}
            </div>
          );
        }}
      </Load>
      <MorePractice />
      {/* the last three exams */}
      <section className="mt-12">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
          <h2>{t("lastExams")}</h2>
          {!!overview.data?.recent.length && (
            <Link href="/results" className="inline-flex min-h-11 items-center font-medium text-link underline underline-offset-4">{t("resultsSee")}</Link>
          )}
        </div>
        <Load query={overview}>{(o) => (o.recent.length ? <ExamList items={o.recent.slice(0, 3)} /> : <NewLearner />)}</Load>
      </section>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <Missions />
        <BoardPeek />
      </div>
      <div className="mt-8"><Saying /></div>
    </>
  );
}

/** The days in a row and the current week. It opens the streak page. */
function StreakCard() {
  const { t, n } = useText();
  const streak = useStreak();
  if (!streak.data) return <div className="min-h-20 lg:min-h-32" />; // keeps the place, so nothing jumps
  const { current, today, week } = streak.data;
  return (
    <section className="box p-4">
      <div className="flex items-center gap-3 lg:mb-3">
        <Flame className="size-7 shrink-0 fill-[#ffb155]" strokeWidth={2} aria-hidden />
        <p className="min-w-0 flex-1 leading-tight">
          <b className="block font-head text-xl leading-tight font-extrabold">{current ? `${n(current)} ${t("streakBig")}` : t("streakStart")}</b>
          <span className="text-sm">{t(today ? "streakToday" : current ? "streakOpen" : "readyFirst")}</span>
        </p>
        <Link href="/streak" aria-label={t("streakNav")}>
          <Go />
        </Link>
      </div>
      <div className="hidden lg:block"><WeekStrip week={week} today={inputDay(new Date().toISOString())} /></div>
    </section>
  );
}

/** More ways to practise, each with one tap. */
function MorePractice() {
  const { t } = useText();
  const due = useCards().data?.due ?? 0;
  const tiles = [
    ["/past", LibraryBig, t("pastTitle"), t("pastPitch")],
    ["/quiz", SlidersHorizontal, t("quizNav"), t("quizPitch")],
    ["/challenge", Swords, t("challengeTitle"), t("challengePitch")],
    ["/play/cards", Layers, t("cardsTitle"), due ? t("dueN", { n: due }) : t("m_cards_new")],
    ["/play/rapid", Timer, t("rapidTitle"), t("rapidShort")],
    ["/play/match", Link2, t("matchTitle"), t("matchShort")],
  ] as const;
  return (
    <section className="mt-10">
      <h2 className="mb-3">{t("morePractice")}</h2>
      <ul className="box grid gap-1 p-2 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map(([href, Icon, title, text]) => (
          <li key={href}>
            <Link href={href} className="flex h-full items-center gap-3 rounded-md p-3 hover:bg-sheet">
              <Icon aria-hidden className="size-6 shrink-0 text-link" />
              <span><b className="block font-semibold">{title}</b><span className="text-sm text-soft">{text}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shown until the first exam is finished. */
function NewLearner() {
  const { t } = useText();
  return (
    <div>
      <p className="text-soft">{t("noExams")}</p>
      <Link href="/walkthrough" className="inline-flex min-h-11 items-center font-medium text-link underline underline-offset-4">
        {t("newHere")}
      </Link>
    </div>
  );
}

/** One kind of exam with its rules and its start button. The violet one is the main one of the page. */
function ModePanel({ mode, pitch, hero, withSubject }: { mode?: ModeStatus; pitch: string; hero?: boolean; withSubject?: boolean }) {
  const text = useText();
  const { t } = text;
  const start = useStart();
  const subjects = useSubjects();
  // 0 means "all subjects"
  const [subject, setSubject] = useState(0);
  if (!mode) return null; // an admin may remove a mode
  // the daily limit is reached
  const usedUp = mode.remaining_today === 0;
  return (
    <section className="box relative h-full overflow-hidden">
      <div className={cx("relative flex h-full flex-col overflow-hidden p-5 sm:p-6", hero ? "on-deep bg-deep text-ink" : "bg-card")}>
        <h2 className={hero ? "text-3xl" : ""}>{text.mode(mode.mode)}</h2>
        <p className="mt-1 text-soft">{pitch}</p>
        <details className="relative">
          <summary className="min-h-11 cursor-pointer py-2 font-medium underline underline-offset-4">{t("beforeExam")}</summary>
          <p className="font-semibold">{t("markGuide", { a: mode.marks_correct_x100 / 100, b: mode.marks_wrong_x100 / 100 })}</p>
          <p className="text-sm">{t("examStartHint")}</p>
        </details>
        <dl className="mt-3 flex flex-wrap gap-x-6">
          <Fact value={mode.question_count} unit={t("questions")} />
          <Fact value={mode.duration_seconds / 60} unit={t("minutes")} />
          <Fact value={(mode.question_count * mode.marks_correct_x100) / 100} unit={t("marks")} />
        </dl>
        {/* What the button does depends on the learner: continue, see the plans, or start. */}
        <div className="mt-auto grid gap-3 pt-4">
          {mode.running_attempt_id ? (
            <>
              <p>{t("running")}</p>
              <LinkButton href={`/exam/${mode.running_attempt_id}`}>{t("continue")}</LinkButton>
            </>
          ) : mode.pro_only ? (
            <LinkButton kind="quiet" href="/pricing">
              {t("proOnly")}: {t("goPro")}
            </LinkButton>
          ) : usedUp ? (
            <>
              <p className="text-soft">{t("noneLeft")}</p>
              <LinkButton kind="quiet" href="/pricing">
                {t("goPro")}
              </LinkButton>
            </>
          ) : (
            <>
              {/* Daily Practice only: choose a subject that has questions */}
              {withSubject && subjects.data && (
                <Select label={t("subject")} value={subject} onChange={(e) => setSubject(Number(e.target.value))}>
                  <option value={0}>{t("anySubject")}</option>
                  {subjects.data
                    .filter((s) => s.questions > 0)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {text.subject(s)}
                      </option>
                    ))}
                </Select>
              )}
              <Button kind={hero ? "main" : "quiet"} className={hero ? "min-h-14! text-xl!" : ""} busy={start.isPending} onClick={() => start.mutate({ mode: mode.mode, ...(subject ? { subject_id: subject } : {}) })}>
                {t("start")}
              </Button>
              {/* null means unlimited, then nothing is shown */}
              {mode.remaining_today !== null && <p className="text-center text-sm">{t("leftToday", { n: mode.remaining_today })}</p>}
            </>
          )}
          <FormError error={start.error} />
        </div>
      </div>
    </section>
  );
}

/** One number with its unit, for example "50 questions". */
function Fact({ value, unit }: { value: number; unit: string }) {
  const { n } = useText();
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="order-last">{unit}</dt>
      <dd className="font-head text-2xl leading-tight font-extrabold tabular-nums">{n(value)}</dd>
    </div>
  );
}
