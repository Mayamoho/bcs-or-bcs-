"use client";
// Marks at stake for each subject, and the map of all topics.
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { level, topicStake } from "@/lib/stats";
import type { Shelves, Tally } from "@/lib/types";
import { Change, SplitBar } from "./bars";
import { StartButton } from "./start";
import { cx, menuClass, percent } from "./ui";

const linkClass = "inline-flex min-h-11 items-center font-medium text-leaf underline decoration-2 underline-offset-4";
const round = (x: number) => Math.round(x * 10) / 10;

/** Each subject as long as its marks in the real exam: what is safe and what is at risk. */
export function StakeList({ subjects, topics }: { subjects: Tally[]; topics: Tally[] }) {
  const { t, n, subject, topic } = useText();
  const [open, setOpen] = useState<number | null>(subjects[0]?.subject_id ?? null);
  const stake = (x: Tally) => x.marks_at_stake ?? 0;
  const total = subjects.reduce((sum, x) => sum + stake(x), 0);
  const top3 = subjects.slice(0, 3).reduce((sum, x) => sum + stake(x), 0); // the API sends the largest first
  const widest = Math.max(...subjects.map((x) => x.syllabus_marks ?? 0), 1);
  return (
    <>
      <p className="mb-4 max-w-prose">{t("stakeText", { n: Math.round(total), p: total ? Math.round((top3 / total) * 100) : 0 })}</p>
      <ul className="box divide-y-2 divide-edge overflow-hidden">
        {subjects.map((x) => {
          const marks = x.syllabus_marks ?? 0;
          const shown = open === x.subject_id;
          const parts = topics.filter((p) => p.subject_id === x.subject_id).map((p) => ({ p, marks: topicStake(p, x) })).filter((p) => p.marks > 0.05).sort((a, b) => b.marks - a.marks);
          return (
            <li key={x.subject_id} className={cx(shown && "bg-sheet")}>
              <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : x.subject_id)} className="grid w-full gap-1.5 px-4 py-3 text-left">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="flex flex-wrap items-baseline gap-x-3 font-medium">
                    {subject(x)} <Change tally={x} />
                  </span>
                  <span className="shrink-0">
                    <b className="font-head text-2xl leading-none font-extrabold text-bad tabular-nums">{n(round(stake(x)))}</b> <span className="text-sm text-soft">{t("ofMarks", { n: marks })}</span>
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="flex-1">
                    {/* the length is the weight of the subject: 30 marks are three times as long as 10 */}
                    <span role="img" aria-label={`${t("safe")} ${n(round(marks - stake(x)))}, ${t("atRisk")} ${n(round(stake(x)))}`} className="bar flex h-7 gap-0.5 bg-edge" style={{ width: `${(marks / widest) * 100}%` }}>
                      <span className="bg-desh" style={{ flexGrow: marks - stake(x) }} />
                      <span className="striped" style={{ flexGrow: stake(x) }} />
                    </span>
                  </span>
                  <ChevronDown className={cx("size-5 shrink-0 transition-transform", shown && "rotate-180")} aria-hidden />
                </span>
              </button>
              {shown && (
                <div className="grid gap-3 px-4 pb-5">
                  <ul className="grid gap-1 border-l-4 border-edge pl-3">
                    {parts.slice(0, 5).map(({ p, marks: m }) => (
                      <li key={p.topic_id} className="flex justify-between gap-3">
                        <span>
                          {topic(p)} <span className="text-sm text-soft">{t("accuracy", { n: percent(p.accuracy) })}</span>
                        </span>
                        <span className="font-semibold tabular-nums">{n(round(m))}</span>
                      </li>
                    ))}
                  </ul>
                  <StartButton body={{ mode: "daily_practice", subject_id: x.subject_id }}>{t("practise")}</StartButton>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p aria-hidden className="mt-4 flex gap-4 text-sm text-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-4 w-6 rounded-sm border-2 border-edge bg-desh" /> {t("safe")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="striped h-4 w-6 rounded-sm border-2 border-edge" /> {t("atRisk")}
        </span>
      </p>
    </>
  );
}

/** Colour and word for each level. The word is always there, so nobody needs to see the colour. */
const looks = {
  weak: { word: "weakL", box: "bg-bad-tint", text: "text-bad" },
  fair: { word: "fairL", box: "bg-gold-tint", text: "text-ink" },
  strong: { word: "strongL", box: "bg-good-tint", text: "text-good" },
} as const;

/** All topics as tiles, the most expensive ones first. A tap shows what to do. */
export function TopicMap({ subjects, topics, shelves }: { subjects: Tally[]; topics: Tally[]; shelves?: Shelves }) {
  const { t, n, subject, topic } = useText();
  const [only, setOnly] = useState(0); // one subject, or 0 for all
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const cost = (x: Tally) => topicStake(x, subjects.find((s) => s.subject_id === x.subject_id));
  const list = topics.filter((x) => !only || x.subject_id === only).sort((a, b) => cost(b) - cost(a));
  const shown = all || only ? list : list.slice(0, 12);
  return (
    <>
      <p className="mb-3 max-w-prose text-soft">{t("topicMapText")}</p>
      <select aria-label={t("subject")} value={only} onChange={(e) => setOnly(Number(e.target.value))} className={cx(menuClass, "mb-4")}>
        <option value={0}>{t("allSubjects")}</option>
        {subjects.map((s) => (
          <option key={s.subject_id} value={s.subject_id}>
            {subject(s)}
          </option>
        ))}
      </select>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {shown.map((x) => {
          const look = looks[level(x.accuracy)];
          const active = open === x.topic_id;
          const waiting = shelves?.subjects.flatMap((s) => s.topics).find((s) => s.id === x.topic_id)?.active ?? 0;
          return (
            <li key={x.topic_id} className={cx("rounded-lg border-3 border-edge", look.box, active && "col-span-full shadow-[5px_5px_0_var(--edge)]")}>
              <button type="button" aria-expanded={active} onClick={() => setOpen(active ? null : (x.topic_id ?? null))} className="grid w-full gap-0.5 p-3 text-left">
                <span className="leading-tight font-semibold">{topic(x)}</span>
                <span className="text-xs text-soft">{subject(x)}</span>
                <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className={cx("text-sm font-semibold", look.text)}>{t(look.word)}</span>
                  <b className="font-head text-2xl leading-none font-extrabold tabular-nums">{n(percent(x.accuracy))}%</b>
                </span>
              </button>
              {active && (
                <div className="grid gap-2 px-3 pb-3">
                  <SplitBar tally={x} />
                  <p>
                    {t("met", { a: x.correct, b: x.total })}, {t("worth", { n: round(cost(x)) })} <Change tally={x} />
                  </p>
                  <div className="flex flex-wrap items-start gap-x-4">
                    <StartButton body={{ mode: "daily_practice", topic_id: x.topic_id }}>{t("practiseTopic")}</StartButton>
                    {waiting > 0 && (
                      <Link href={`/vault?topic=${x.topic_id}`} className={linkClass}>
                        {t("seeMistakes", { n: waiting })}
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!only && list.length > 12 && (
        <button type="button" className={cx(linkClass, "mt-2")} onClick={() => setAll(!all)}>
          {all ? t("fewTopics") : t("moreTopics", { n: list.length })}
        </button>
      )}
    </>
  );
}
