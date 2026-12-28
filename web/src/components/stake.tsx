"use client";
// Where the 200 marks go, one square for each mark, and the topics sorted by what to do next.
import Link from "next/link";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { expected, groupOf, TOPIC_GROUPS, topicStake, wholeMarks } from "@/lib/stats";
import type { Shelves, Subject, Tally } from "@/lib/types";
import { Change, SplitBar, SplitLegend } from "./bars";
import { StartButton } from "./start";
import { cx, menuClass } from "./ui";

const linkClass = "inline-flex min-h-11 items-center font-medium text-leaf underline decoration-2 underline-offset-4";

/** Looks of a square: you get the mark, you lose it, or nobody knows yet. */
const squares = { get: "border-edge bg-desh", lose: "border-edge striped", open: "border-dashed border-edge bg-card" };

/** One square for each mark. Ten form a group, so they are easy to count. */
function Squares({ get, lose, open, label }: { get: number; lose: number; open: number; label: string }) {
  const kinds = [...Array<"get">(get).fill("get"), ...Array<"lose">(lose).fill("lose"), ...Array<"open">(open).fill("open")];
  const tens = Array.from({ length: Math.ceil(kinds.length / 10) }, (_, i) => kinds.slice(i * 10, i * 10 + 10));
  return (
    <span role="img" aria-label={label} className="flex flex-wrap gap-x-2.5 gap-y-1.5">
      {tens.map((ten, i) => (
        <span key={i} className="flex gap-0.75">
          {ten.map((kind, j) => (
            <span key={j} className={cx("size-3.5 rounded-[3px] border-2 sm:size-4.5", squares[kind])} />
          ))}
        </span>
      ))}
    </span>
  );
}

/** Every subject of the real exam with the marks to expect today. The largest loss comes first. */
export function MarksList({ subjects, tallies, score }: { subjects: Subject[]; tallies: Tally[]; score: number }) {
  const { t, subject } = useText();
  // the API sends the largest loss first; subjects without practice follow
  const known = tallies.flatMap((tally) => {
    const s = subjects.find((x) => x.id === tally.subject_id && x.syllabus_marks > 0);
    return s ? [{ s, tally }] : [];
  });
  const fresh = subjects.filter((s) => s.syllabus_marks > 0 && !known.some((k) => k.s.id === s.id));
  // whole marks that add up to the score at the top of the page
  const gets = wholeMarks(known.map(({ s, tally }) => ({ value: expected(s.syllabus_marks, tally), most: s.syllabus_marks })), score);
  const got = gets.reduce((a, b) => a + b, 0);
  const open = fresh.reduce((sum, s) => sum + s.syllabus_marks, 0);
  const lost = known.reduce((sum, k) => sum + k.s.syllabus_marks, 0) - got;
  return (
    <>
      <p className="max-w-prose text-lg">
        {t("stakeText", { a: got, b: lost })} {open > 0 && t("unknownMarks", { n: open })}
      </p>
      <ul className="my-4 flex flex-wrap gap-x-5 gap-y-1">
        {(["get", "lose", "open"] as const).filter((k) => k !== "open" || open > 0).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span aria-hidden className={cx("size-4.5 rounded-[3px] border-2", squares[k])} /> {t(`${k}L`)}
          </li>
        ))}
        <li className="text-soft">{t("oneSquare")}</li>
      </ul>
      <ul className="box divide-y-3 divide-edge overflow-hidden">
        {known.map(({ s, tally }, i) => {
          const lose = s.syllabus_marks - gets[i];
          return (
            <li key={s.id} className="grid gap-2.5 p-4 sm:px-5">
              {i === 0 && lose > 0 && <p className="justify-self-start rounded border-2 border-edge bg-gold px-2.5 py-0.5 text-sm font-semibold text-black">{t("startHere")}</p>}
              <div className="grid items-center justify-items-start gap-x-4 gap-y-3 min-[380px]:grid-cols-[minmax(0,1fr)_auto]">
                <div className="grid gap-2">
                  <h3 className="flex flex-wrap items-baseline gap-x-3 leading-tight">
                    {subject(s)} <Change tally={tally} />
                  </h3>
                  <Squares get={gets[i]} lose={lose} open={0} label={`${t("youGet", { n: gets[i] })}, ${t("youLose", { n: lose })}`} />
                  <p className="flex flex-wrap gap-x-5 font-semibold">
                    <span className="text-good">{t("youGet", { n: gets[i] })}</span>
                    <span className="text-bad">{t("youLose", { n: lose })}</span>
                  </p>
                </div>
                <StartButton kind={i === 0 ? "main" : "quiet"} body={{ mode: "daily_practice", subject_id: s.id }}>
                  {t("practiseTopic")}
                </StartButton>
              </div>
            </li>
          );
        })}
        {fresh.map((s) => (
          <li key={s.id} className="grid items-center justify-items-start gap-x-4 gap-y-3 p-4 min-[380px]:grid-cols-[minmax(0,1fr)_auto] sm:px-5">
            <div className="grid gap-2">
              <h3 className="leading-tight">{subject(s)}</h3>
              <Squares get={0} lose={0} open={s.syllabus_marks} label={t("openL")} />
              <p className="font-semibold text-soft">{t("openL")}</p>
            </div>
            {s.questions > 0 && (
              <StartButton kind="quiet" body={{ mode: "daily_practice", subject_id: s.id }}>
                {t("practiseTopic")}
              </StartButton>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The colour of each group. The title says the same in words. */
const bands = { weak: "bg-sun text-black", fair: "bg-gold text-black", strong: "bg-desh text-black", new: "bg-sheet" };

/** All topics in four groups: study first, practise more, known, and too early to say. */
export function TopicGroups({ subjects, topics, shelves }: { subjects: Tally[]; topics: Tally[]; shelves?: Shelves }) {
  const { t, n, subject } = useText();
  const [only, setOnly] = useState(0); // one subject, or 0 for all
  const cost = (x: Tally) => topicStake(x, subjects.find((s) => s.subject_id === x.subject_id));
  const list = topics.filter((x) => !only || x.subject_id === only).sort((a, b) => cost(b) - cost(a)); // the most marks first
  const groups = TOPIC_GROUPS.map((key) => ({ key, items: list.filter((x) => groupOf(x) === key) })).filter((g) => g.items.length);
  return (
    <>
      <p className="mb-3 max-w-prose text-lg">{t(topics.some((x) => groupOf(x) === "weak") ? "topicMapText" : "topicsEarly")}</p>
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <select aria-label={t("subject")} value={only} onChange={(e) => setOnly(Number(e.target.value))} className={menuClass}>
          <option value={0}>{t("allSubjects")}</option>
          {subjects.map((s) => (
            <option key={s.subject_id} value={s.subject_id}>
              {subject(s)}
            </option>
          ))}
        </select>
        <SplitLegend />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {groups.map((g) => (
          <section key={g.key} className="box overflow-hidden">
            <div className={cx("border-b-3 border-edge px-4 py-3", bands[g.key])}>
              <h3 className="flex items-baseline justify-between gap-3 text-xl">
                {t(`g_${g.key}`)} <span className="text-2xl tabular-nums">{n(g.items.length)}</span>
              </h3>
              <p className="text-sm">{t(`g_${g.key}_t`)}</p>
            </div>
            <TopicRows key={only} items={g.items} shelves={shelves} />
          </section>
        ))}
      </div>
    </>
  );
}

/** The topics of one group. The first four are enough to begin with. */
function TopicRows({ items, shelves }: { items: Tally[]; shelves?: Shelves }) {
  const { t, subject, topic } = useText();
  const [all, setAll] = useState(false);
  const waiting = (id?: number) => shelves?.subjects.flatMap((s) => s.topics).find((x) => x.id === id)?.active ?? 0;
  return (
    <>
      <ul className="divide-y-2 divide-line">
        {(all ? items : items.slice(0, 4)).map((x) => (
          <li key={x.topic_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
            <div className="grid min-w-0 flex-1 basis-48 gap-1">
              <p className="leading-snug">
                <b className="font-semibold">{topic(x)}</b> <span className="text-sm text-soft">{subject(x)}</span>
              </p>
              <SplitBar tally={{ ...x, before: null }} />
              <p className="flex flex-wrap items-center gap-x-3 text-sm">
                <span className="font-semibold">{t("met", { a: x.correct, b: x.total })}</span>
                <Change tally={x} />
                {waiting(x.topic_id) > 0 && (
                  <Link href={`/vault?topic=${x.topic_id}`} className={linkClass}>
                    {t("seeMistakes", { n: waiting(x.topic_id) })}
                  </Link>
                )}
              </p>
            </div>
            <StartButton kind="quiet" body={{ mode: "daily_practice", topic_id: x.topic_id }}>
              {t("practiseTopic")}
            </StartButton>
          </li>
        ))}
      </ul>
      {items.length > 4 && (
        <button type="button" className={cx(linkClass, "px-4 pb-2")} onClick={() => setAll(!all)}>
          {all ? t("fewTopics") : t("moreTopics", { n: items.length })}
        </button>
      )}
    </>
  );
}
