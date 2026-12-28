"use client";
// Home: start an exam with one tap, or continue the running one.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExams, useMe, useSubjects, useSubscription } from "@/lib/session";
import type { ModeStatus, Overview } from "@/lib/types";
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
      <Today />
      {/* greets with the first name only, by the time in Dhaka */}
      <h1 className="mt-1">{t(greeting(), { name: me.data?.name.split(" ")[0] ?? "" })}</h1>
      <p className="mt-1 text-soft">
        {t("target", { n: text.ordinal(me.data?.target_bcs ?? 0) })}
        {plan.data && <span className="ml-3 rounded-md bg-gold-tint px-2.5 py-0.5 text-sm font-semibold text-deep">{t(plan.data.is_pro ? "pro" : "free")}</span>}
      </p>
      {/* the three kinds of exam that can be started here */}
      <Load query={exams}>
        {(list) => {
          // picks one kind of exam out of the list
          const find = (mode: string) => list.find((m) => m.mode === mode);
          return (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <ModePanel mode={find("quick_run")} pitch={t("quickPitch")} hero />
              <div className="grid gap-4">
                <ModePanel mode={find("full_mock")} pitch={t("mockPitch")} />
                <ModePanel mode={find("daily_practice")} pitch={t("practicePitch")} withSubject />
              </div>
            </div>
          );
        }}
      </Load>
      {/* the work for today, the journey so far, and a proverb */}
      <div className="mt-9 grid gap-4 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <Missions />
          <Saying />
        </div>
        <div>{!!overview.data?.exams && <Journey overview={overview.data} short />}</div>
      </div>
      {/* the daily streak and the last three exams */}
      <section className="mt-9">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2>{t("lastExams")}</h2>
          {!!overview.data?.streak_days && <p className="font-medium text-print">{t("streak", { n: overview.data.streak_days })}</p>}
        </div>
        <Load query={overview}>{(o) => (o.recent.length ? <ExamList items={o.recent.slice(0, 3)} /> : <NewLearner />)}</Load>
      </section>
    </>
  );
}

/** Shown until the first exam is finished. */
function NewLearner() {
  const { t } = useText();
  return (
    <div>
      <p className="text-soft">{t("noExams")}</p>
      <Link href="/#walkthrough" className="inline-flex min-h-11 items-center font-medium text-print underline underline-offset-4">
        {t("newHere")}
      </Link>
    </div>
  );
}

/** One kind of exam with its rules and its start button. */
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
    <section className={hero ? "flex flex-col rounded-xl border-2 border-line bg-sheet p-5" : "rounded-xl border border-line p-5"}>
      <h2 className={hero ? "text-2xl" : undefined}>{text.mode(mode.mode)}</h2>
      <p className="mt-1 text-soft">{pitch}</p>
      {/* number of questions, minutes and marks */}
      <dl className="mt-3 flex gap-6">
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
            <Button kind={hero ? "main" : "quiet"} busy={start.isPending} onClick={() => start.mutate({ mode: mode.mode, ...(subject ? { subject_id: subject } : {}) })}>
              {t("start")}
            </Button>
            {/* null means unlimited, then nothing is shown */}
            {mode.remaining_today !== null && <p className="text-center text-sm text-soft">{t("leftToday", { n: mode.remaining_today })}</p>}
          </>
        )}
        <FormError error={start.error} />
      </div>
    </section>
  );
}

/** One number with its unit, for example "50 questions". */
function Fact({ value, unit }: { value: number; unit: string }) {
  const { n } = useText();
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="order-last text-sm text-soft">{unit}</dt>
      <dd className="text-2xl font-bold tabular-nums font-stretch-[85%]">{n(value)}</dd>
    </div>
  );
}

/** The ten subjects of an exam, each as wide as its marks in the official syllabus. */
function SubjectMix() {
  const { t, n, subject } = useText();
  const subjects = (useSubjects().data ?? []).filter((s) => s.syllabus_marks > 0);
  return (
    <div className="my-auto pt-5">
      <p className="mb-2 text-sm text-soft">{t("mixOf")}</p>
      {/* on a phone one bar is enough, so the start button stays in sight */}
      <div aria-hidden className="flex h-5 gap-0.5 lg:hidden">
        {subjects.map((s, i) => (
          <span key={s.id} className={cx("rounded-sm", i % 2 ? "bg-desh/55" : "bg-desh")} style={{ flexGrow: s.syllabus_marks }} />
        ))}
      </div>
      <ul className="hidden gap-1.5 text-sm lg:grid xl:grid-cols-2 xl:gap-x-5">
        {subjects.map((s) => (
          <li key={s.id} className="grid grid-cols-[1fr_auto] gap-x-2 leading-tight">
            <span>{subject(s)}</span>
            <span className="text-soft tabular-nums">{n(s.syllabus_marks)}</span>
            <span aria-hidden className="col-span-2 mt-1 h-1 rounded bg-white">
              <span className="block h-full rounded bg-desh/70" style={{ width: `${(s.syllabus_marks / 30) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
