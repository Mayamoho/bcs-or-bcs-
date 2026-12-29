"use client";
// Home: start an exam with one tap, or continue the running one.
import { useQuery } from "@tanstack/react-query";
import { Flame, Layers, LibraryBig, Link2, SlidersHorizontal, Swords, Timer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import { useCards, useExams, useMe, useStreak, useSubjects, useSubscription } from "@/lib/session";
import type { ModeStatus, Overview } from "@/lib/types";
import { Go, Shape, Tile, toneClass, WeekStrip, type ShapeName, type Tone } from "./blocks";
import { BoardPeek } from "./board-page";
import { Saying, Today } from "./deshi";
import { ExamList } from "./exam-list";
import { Missions } from "./missions";
import { Journey } from "./progress-page";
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
      {/* the kinds of exam that can be started here */}
      <Load query={exams}>
        {(list) => {
          // picks one kind of exam out of the list
          const find = (mode: string) => list.find((m) => m.mode === mode);
          return (
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
              <ModePanel mode={find("quick_run")} pitch={t("quickPitch")} hero />
              <div className="grid gap-6">
                <ModePanel mode={find("full_mock")} pitch={t("mockPitch")} tone="orange" shape="sun" />
                <ModePanel mode={find("daily_practice")} pitch={t("practicePitch")} tone="mint" shape="flower" withSubject />
              </div>
              <div className="lg:col-span-2">
                <ModePanel mode={find("model_test")} pitch={t("modelPitch")} tone="sky" shape="steps" />
              </div>
            </div>
          );
        }}
      </Load>
      <MorePractice />
      {/* the work for today, the leaderboard, the journey so far, and a proverb */}
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <Missions />
          <Saying />
        </div>
        <div className="grid gap-6">
          <BoardPeek />
          {!!overview.data?.exams && <Journey overview={overview.data} short />}
        </div>
      </div>
      {/* the last three exams */}
      <section className="mt-12">
        <h2 className="mb-3">{t("lastExams")}</h2>
        <Load query={overview}>{(o) => (o.recent.length ? <ExamList items={o.recent.slice(0, 3)} /> : <NewLearner />)}</Load>
      </section>
    </>
  );
}

/** The days in a row and the current week. It opens the streak page. */
function StreakCard() {
  const { t, n } = useText();
  const streak = useStreak();
  if (!streak.data) return <div className="min-h-32" />; // keeps the place, so nothing jumps
  const { current, today, week } = streak.data;
  return (
    <section className={cx("box p-4", toneClass("lime"))}>
      <div className="mb-3 flex items-center gap-3">
        <Flame className="size-10 shrink-0 fill-[#ffb155]" strokeWidth={2} aria-hidden />
        <p className="min-w-0 flex-1 leading-tight">
          <b className="block font-head text-xl leading-tight font-extrabold">{current ? `${n(current)} ${t("streakBig")}` : t("streakStart")}</b>
          <span className="text-sm">{t(today ? "streakToday" : current ? "streakOpen" : "readyFirst")}</span>
        </p>
        <Link href="/streak" aria-label={t("streakNav")}>
          <Go />
        </Link>
      </div>
      <WeekStrip week={week} today={inputDay(new Date().toISOString())} />
    </section>
  );
}

/** More ways to practise, each with one tap. */
function MorePractice() {
  const { t } = useText();
  const due = useCards().data?.due ?? 0;
  const tiles = [
    ["/past", LibraryBig, "pink", "ring", t("pastTitle"), t("pastPitch")],
    ["/quiz", SlidersHorizontal, "mint", "bolt", t("quizNav"), t("quizPitch")],
    ["/challenge", Swords, "orange", "sun", t("challengeTitle"), t("challengePitch")],
    ["/play/cards", Layers, "lilac", "flower", t("cardsTitle"), due ? t("dueN", { n: due }) : t("m_cards_new")],
    ["/play/rapid", Timer, "yellow", "bolt", t("rapidTitle"), t("rapidShort")],
    ["/play/match", Link2, "lime", "steps", t("matchTitle"), t("matchShort")],
  ] as const;
  return (
    <section className="mt-10">
      <h2 className="mb-3">{t("morePractice")}</h2>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-5">
        {tiles.map(([href, icon, tone, shape, title, text]) => (
          <li key={href}>
            <Tile href={href} icon={icon} tone={tone} shape={shape} title={title} className="h-full min-h-44">
              {text}
            </Tile>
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
function ModePanel({ mode, pitch, hero, tone = "white", shape, withSubject }: { mode?: ModeStatus; pitch: string; hero?: boolean; tone?: Tone; shape?: ShapeName; withSubject?: boolean }) {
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
      <div className={cx("relative flex h-full flex-col overflow-hidden p-5 sm:p-6", hero ? "on-deep bg-deep text-ink" : toneClass(tone))}>
        {hero && <Shape name="flower" className="absolute -top-10 -right-10 size-44" fill="#ff9dd8" />}
        {shape && <Shape name={shape} className="absolute -top-7 -right-7 size-32" />}
        <h2 className={cx("relative pr-24", hero && "text-4xl")}>{text.mode(mode.mode)}</h2>
        <p className={cx("relative mt-1 max-w-prose pr-16", !hero && "text-soft")}>{pitch}</p>
        {/* number of questions, minutes and marks */}
        <dl className="mt-3 flex flex-wrap gap-x-6">
          <Fact value={mode.question_count} unit={t("questions")} />
          <Fact value={mode.duration_seconds / 60} unit={t("minutes")} />
          <Fact value={(mode.question_count * mode.marks_correct_x100) / 100} unit={t("marks")} />
        </dl>
        {hero && <SubjectMix />}
        {/* What the button does depends on the learner: continue, see the plans, or start. */}
        <div className="mt-4 grid gap-3">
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
      <dd className="font-head text-3xl leading-tight font-extrabold tabular-nums">{n(value)}</dd>
    </div>
  );
}

/** The ten subjects of an exam, each as wide as its marks in the official syllabus. */
function SubjectMix() {
  const { t, n, subject } = useText();
  const subjects = (useSubjects().data ?? []).filter((s) => s.syllabus_marks > 0);
  return (
    // not on a phone, so the start button stays in sight
    <div className="my-auto hidden pt-5 lg:block">
      <p className="mb-2 text-sm">{t("mixOf")}</p>
      <ul className="grid gap-1.5 text-sm xl:grid-cols-2 xl:gap-x-5">
        {subjects.map((s) => (
          <li key={s.id} className="grid grid-cols-[1fr_auto] gap-x-2 leading-tight">
            <span>{subject(s)}</span>
            <b className="tabular-nums">{n(s.syllabus_marks)}</b>
            <span aria-hidden className="col-span-2 mt-1 h-2.5 rounded-sm border-2 border-edge">
              <span className="block h-full bg-ink" style={{ width: `${(s.syllabus_marks / 30) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
