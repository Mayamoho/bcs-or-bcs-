"use client";
// The two lists of a result: all subjects, and the topics that cost the most marks.
import { ChevronDown, Dumbbell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { lostMarks, wonMarks } from "@/lib/stats";
import type { Summary, Tally } from "@/lib/types";
import { Change, SplitBar, SplitLegend } from "./bars";
import { StartButton } from "./start";
import { cx, percent, Tabs } from "./ui";

const linkClass = "inline-flex min-h-11 items-center font-medium text-link underline decoration-2 underline-offset-4";
const round = (x: number) => Math.round(x * 10) / 10;

/** Every subject of an exam. A tap opens its topics and what to do next. */
export function SubjectList({ subjects, topics, summary: s, onSee, readOnly }: { subjects: Tally[]; topics: Tally[] | null; summary: Summary; onSee: (subjectId: number) => void; readOnly?: boolean }) {
  const { t, n, subject, topic } = useText();
  const [sort, setSort] = useState<"lost" | "syllabus">("lost");
  const lost = (x: Tally) => lostMarks(x, s.marks_right, s.marks_wrong);
  // the API sends the subjects by their marks at stake; the ID follows the syllabus
  const list = [...subjects].sort((a, b) => (sort === "lost" ? lost(b) - lost(a) : a.subject_id - b.subject_id));
  const worst = [...subjects].sort((a, b) => lost(b) - lost(a))[0];
  const [open, setOpen] = useState<number | null>(worst && lost(worst) > 0 ? worst.subject_id : null); // the most expensive one is open
  return (
    <>
      <p className="mb-3 max-w-prose">{worst && lost(worst) > 0 ? t("biggestLoss", { s: subject(worst), n: round(lost(worst)) }) : t("allRight")}</p>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SplitLegend before={subjects.some((x) => x.before != null)} />
        <Tabs label={t("bySubject")} value={sort} onChange={setSort} options={[["lost", t("sortLost")], ["syllabus", t("sortSyllabus")]]} />
      </div>
      <ul className="box divide-y-2 divide-edge overflow-hidden">
        {list.map((x) => {
          const shown = open === x.subject_id;
          const parts = (topics ?? []).filter((p) => p.subject_id === x.subject_id).sort((a, b) => lost(b) - lost(a));
          const missed = x.wrong + x.skipped;
          return (
            <li key={x.subject_id} className={cx(shown && "bg-sheet")}>
              <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : x.subject_id)} className="grid w-full gap-1.5 px-3 py-3 text-left sm:px-4">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{subject(x)}</span>
                  <span className="shrink-0 tabular-nums">
                    <b className="font-head text-xl">{n(round(wonMarks(x, s.marks_right, s.marks_wrong)))}</b> <span className="text-soft">/ {n(x.total * s.marks_right)}</span>
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <SplitBar tally={x} tall />
                  <ChevronDown className={cx("size-5 shrink-0 transition-transform", shown && "rotate-180")} aria-hidden />
                </span>
                <span className="flex flex-wrap items-center gap-x-3 text-sm text-soft">
                  {!!x.syllabus_marks && t("inReal", { n: x.syllabus_marks })}
                  <Change tally={x} />
                </span>
              </button>
              {shown && (
                <div className="grid gap-3 px-3 pb-5 sm:px-4">
                  {parts.length > 0 && (
                    <ul aria-label={t("topicsHere")} className="grid gap-2 border-l-4 border-edge pl-3">
                      {parts.map((p) => (
                        <li key={p.topic_id} className="grid grid-cols-[minmax(0,1fr)_7rem_2.75rem] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_3rem]">
                          <span>{topic(p)}</span>
                          <SplitBar tally={p} />
                          <span className="text-right tabular-nums">
                            {n(p.correct)}/{n(p.total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {x.before != null && <p className="text-sm text-soft">{t("wasBefore", { n: percent(x.before) })}</p>}
                  <div className="flex flex-wrap items-start gap-3">
                    {!readOnly && <StartButton body={{ mode: "daily_practice", subject_id: x.subject_id }}>{t("practise")}</StartButton>}
                    {missed > 0 && (
                      <button type="button" className={linkClass} onClick={() => onSee(x.subject_id)}>
                        {t("seeMistakes", { n: missed })}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The topics that cost the most marks in this exam, with a way to work on each. */
export function WeakTopics({ topics, summary: s, readOnly }: { topics: Tally[]; summary: Summary; readOnly?: boolean }) {
  const { t, n, subject, topic } = useText();
  const lost = (x: Tally) => lostMarks(x, s.marks_right, s.marks_wrong);
  const list = topics.filter((x) => lost(x) > 0).sort((a, b) => lost(b) - lost(a) || a.accuracy - b.accuracy).slice(0, 6);
  if (!list.length) return <p>{t("noWeak")}</p>;
  return (
    <>
      <p className="mb-3 max-w-prose text-soft">{t("weakIntro")}</p>
      <ol className="grid gap-4">
        {list.map((x, i) => (
          <li key={x.topic_id} className="box flex gap-4 p-4">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded border-3 border-edge bg-miss font-head text-2xl leading-none font-extrabold text-black">
              {n(i + 1)}
            </span>
            <div className="grid min-w-0 flex-1 gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">
                  {topic(x)} <span className="font-normal text-soft">{subject(x)}</span>
                </p>
                <span className="shrink-0 tabular-nums">
                  {n(x.correct)}/{n(x.total)}
                </span>
              </div>
              <SplitBar tally={x} />
              <p className="flex flex-wrap items-center gap-x-3">
                <b className="text-bad">{t("lostHere", { n: round(lost(x)) })}</b> <Change tally={x} />
              </p>
              {!readOnly && (
                <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                  <StartButton kind="quiet" body={{ mode: "daily_practice", topic_id: x.topic_id }}>
                    <Dumbbell className="size-4" aria-hidden />
                    {t("practiseTopic")}
                  </StartButton>
                  <Link href={`/vault?topic=${x.topic_id}`} className={linkClass}>
                    {t("openVault")}
                  </Link>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
