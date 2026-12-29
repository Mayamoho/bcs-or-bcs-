"use client";
// The question bank: past BCS questions by exam (folders) or by topic (lists), and a mix of all.
import { ChevronRight, LibraryBig } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { examDay } from "@/lib/past";
import { useExams, usePastBank, useSubjects } from "@/lib/session";
import type { PastBank } from "@/lib/types";
import { Meter } from "./bars";
import { Folder, Go, Shape, toneAt, toneClass } from "./blocks";
import { SearchForm } from "./search-form";
import { StartButton } from "./start";
import { cx, LinkButton, Load, Select, Tabs } from "./ui";

export function PastPage() {
  const { t, ordinal } = useText();
  const router = useRouter();
  const bank = usePastBank();
  const [by, setBy] = useState<"year" | "topic">("year");
  return (
    <>
      <h1>{t("pastTitle")}</h1>
      <Load query={bank}>
        {(b) =>
          b.papers.length === 0 ? (
            <p className="mt-4">{t("emptySet")}</p>
          ) : (
            <>
              <p className="mt-2 max-w-prose text-lg">{t("pastIntro", { n: b.papers.reduce((sum, p) => sum + p.questions, 0), a: ordinal(b.papers[b.papers.length - 1].bcs_no), b: ordinal(b.papers[0].bcs_no) })}</p>
              <div className="mt-5 max-w-2xl">
                <SearchForm onSearch={(text) => router.push(`/search?q=${encodeURIComponent(text)}`)} />
              </div>
              <MixPanel />
              <div className="mt-10">
                <Tabs label={t("pastTitle")} value={by} onChange={setBy} options={[["year", t("byYear")], ["topic", t("byTopicTab")]]} />
              </div>
              {by === "year" ? <Years bank={b} /> : <Topics bank={b} />}
              <p className="mt-8 max-w-prose text-soft">{t("pastHow")}</p>
            </>
          )
        }
      </Load>
    </>
  );
}

/** Twenty questions from all exams, or from one subject. */
function MixPanel() {
  const { t, n, subject } = useText();
  const mode = useExams().data?.find((m) => m.mode === "past_bcs");
  const subjects = useSubjects().data ?? [];
  const [only, setOnly] = useState(0); // one subject, or 0 for all
  return (
    <section className="box mt-6 overflow-hidden">
      <div className="on-deep relative grid gap-4 overflow-hidden bg-deep p-5 text-ink sm:p-6">
        <Shape name="ring" className="absolute -top-10 -right-10 size-32 sm:size-44" fill="#8cc6ff" />
        <div className="relative pr-24">
          <h2 className="text-3xl">{t("pastMix")}</h2>
          {mode && (
            <p className="mt-1 text-lg">
              {n(mode.question_count)} {t("questions")}, {n(mode.duration_seconds / 60)} {t("minutes")}
            </p>
          )}
        </div>
        <PastStart blocked={<p>{t("pastRunning")}</p>}>
          <div className="relative grid max-w-md gap-4">
            <Select label={t("subject")} value={only} onChange={(e) => setOnly(Number(e.target.value))}>
              <option value={0}>{t("anySubject")}</option>
              {subjects.filter((s) => s.questions > 0).map((s) => (
                <option key={s.id} value={s.id}>
                  {subject(s)}
                </option>
              ))}
            </Select>
            <StartButton body={{ mode: "past_bcs", ...(only && { subject_id: only }) }}>{t("start")}</StartButton>
            {mode?.remaining_today != null && <p className="text-sm">{t("leftToday", { n: mode.remaining_today })}</p>}
          </div>
        </PastStart>
      </div>
    </section>
  );
}

/** Shows its content when a past set can be started. Otherwise it says why not and what to do. */
export function PastStart({ children, blocked }: { children: React.ReactNode; blocked?: React.ReactNode }) {
  const { t } = useText();
  const mode = useExams().data?.find((m) => m.mode === "past_bcs");
  if (mode?.running_attempt_id)
    return (
      <div className="relative grid justify-items-start gap-3">
        {blocked ?? <p>{t("pastRunning")}</p>}
        <LinkButton href={`/exam/${mode.running_attempt_id}`}>{t("continue")}</LinkButton>
      </div>
    );
  if (mode?.pro_only || mode?.remaining_today === 0)
    return (
      <div className="relative grid justify-items-start gap-3">
        <p>{t(mode.pro_only ? "proOnly" : "noneLeft")}</p>
        <LinkButton href="/pricing" kind="quiet">
          {t("goPro")}
        </LinkButton>
      </div>
    );
  return children;
}

/** One folder for each exam, the newest first. */
function Years({ bank }: { bank: PastBank }) {
  const { t, ordinal, date } = useText();
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
      {bank.papers.map((p, i) => {
        const day = examDay(p.bcs_no);
        const label = t("pastRight", { a: p.right, b: p.questions });
        return (
          <li key={p.bcs_no}>
            <Link href={`/past/${p.bcs_no}`} className="group block">
              <Folder tone={toneAt(i)} className="gap-2 p-3.5! group-hover:bg-sheet sm:p-4!">
                <span className="flex items-start justify-between gap-2">
                  <span aria-hidden className={cx("flex size-11 items-center justify-center rounded-lg border-3 border-[#0c0912]", toneClass(toneAt(i)))}>
                    <LibraryBig className="size-6" />
                  </span>
                  <Go className="size-9!" />
                </span>
                <span className="font-head text-2xl leading-tight font-extrabold">{t("bcsTag", { n: ordinal(p.bcs_no) })}</span>
                {day && <span className="-mt-2 text-sm text-soft">{date(day)}</span>}
                <Meter share={p.right / p.questions} label={label} />
                <span className="text-sm leading-tight">{label}</span>
              </Folder>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** One box for each subject with its topics. */
function Topics({ bank }: { bank: PastBank }) {
  const { t, n, subject, topic } = useText();
  return (
    <ul className="mt-5 grid items-start gap-6 md:grid-cols-2">
      {bank.subjects.map((s, i) => (
        <li key={s.id} className="box overflow-hidden">
          <h2 className={cx("flex items-center justify-between gap-3 border-b-3 border-edge px-4 py-2.5 text-xl", toneClass(toneAt(i)))}>
            {subject(s)}
            <span className="shrink-0 text-base font-semibold tabular-nums">
              {n(s.right)} / {n(s.questions)}
            </span>
          </h2>
          <ul className="divide-y-2 divide-line">
            {s.topics.map((x) => (
              <li key={x.id}>
                <Link href={`/past/topic/${x.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-sheet">
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-semibold">{topic(x)}</span>
                    <span className="text-sm text-soft">{t("pastRight", { a: x.right, b: x.questions })}</span>
                  </span>
                  <span className="w-16 shrink-0 sm:w-24">
                    <Meter share={x.right / x.questions} label={t("pastRight", { a: x.right, b: x.questions })} />
                  </span>
                  <ChevronRight className="size-5 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
