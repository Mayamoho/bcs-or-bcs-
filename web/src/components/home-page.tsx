"use client";
// Home: start an exam with one tap, or continue the running one.
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExams, useMe, useSubjects, useSubscription } from "@/lib/session";
import type { ModeStatus, Overview } from "@/lib/types";
import { ExamList } from "./exam-list";
import { Button, FormError, LinkButton, Load, Select } from "./ui";

/** Starts an exam and opens it. If one is running already, the API returns that one. */
export function useStart() {
  const router = useRouter();
  return useMutation({
    // sends the kind of exam, and the subject if one was chosen
    mutationFn: (body: { mode: string; subject_id?: number }) => api<{ id: string }>("/attempts", "POST", body),
    // opens the new exam
    onSuccess: ({ id }) => router.push(`/exam/${id}`),
  });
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
      {/* greets with the first name only */}
      <h1>{t("hello", { name: me.data?.name.split(" ")[0] ?? "" })}</h1>
      <p className="mt-1 text-soft">
        {t("target", { n: text.ordinal(me.data?.target_bcs ?? 0) })}
        {plan.data && <span className="ml-3 rounded-full border border-print/50 px-2.5 py-0.5 text-sm font-medium text-print">{t(plan.data.is_pro ? "pro" : "free")}</span>}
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
      {hero && <EmptySheet count={mode.question_count} />}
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

/** The empty bubbles that wait for the learner: one per question. */
function EmptySheet({ count }: { count: number }) {
  return (
    <div aria-hidden className="my-auto grid grid-cols-[repeat(25,minmax(0,1fr))] gap-1 pt-4 lg:grid-cols-10 lg:gap-x-3 lg:gap-y-2.5">
      {Array.from({ length: Math.min(count, 100) }, (_, i) => (
        <span key={i} className="aspect-square rounded-full border border-print/50 bg-white lg:aspect-auto lg:h-7" />
      ))}
    </div>
  );
}
