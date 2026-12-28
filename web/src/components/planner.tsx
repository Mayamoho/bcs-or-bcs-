"use client";
// "What if": one slider per subject shows what better results are worth in the real exam.
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { expected, planned } from "@/lib/stats";
import type { Subject, Tally } from "@/lib/types";
import { Button, percent } from "./ui";

const round = (x: number) => Math.round(x * 10) / 10;

export function Planner({ subjects, tallies }: { subjects: Subject[]; tallies: Tally[] }) {
  const { t, n, subject } = useText();
  const [targets, setTargets] = useState<Record<number, number>>({}); // subject -> percent; empty = as it is now
  const rows = subjects.filter((s) => s.syllabus_marks > 0).map((s) => {
    const tally = tallies.find((x) => x.subject_id === s.id);
    const now = percent(tally?.accuracy ?? 0);
    const target = targets[s.id] ?? now;
    return { s, tally, now, target, marks: target === now ? expected(s.syllabus_marks, tally) : planned(s.syllabus_marks, target / 100, tally), before: expected(s.syllabus_marks, tally) };
  });
  const total = rows.reduce((sum, r) => sum + r.marks, 0);
  const gain = round(total - rows.reduce((sum, r) => sum + r.before, 0));
  // where ten points more bring the most marks
  const best = [...rows].filter((r) => r.now <= 90).map((r) => ({ r, win: planned(r.s.syllabus_marks, (r.now + 10) / 100, r.tally) - planned(r.s.syllabus_marks, r.now / 100, r.tally) })).sort((a, b) => b.win - a.win || a.r.now - b.r.now)[0];
  return (
    <div>
      <p className="max-w-prose text-soft">{t("plannerText")}</p>
      {best && <p className="mt-1 font-medium">{t("bestWin", { s: subject(best.r.s), n: round(best.win) })}</p>}
      {/* the result stays in view while the sliders move */}
      <div role="status" className="sticky top-0 z-5 my-4 flex flex-wrap items-center gap-x-5 gap-y-1 box bg-gold px-4 py-2 text-black">
        <p>
          {t("target200")}: <b className="font-head text-3xl tabular-nums">{n(round(Math.max(total, 0)))}</b> <span>{t("outOf")}</span>
        </p>
        {gain !== 0 && <p className="font-semibold">{t(gain > 0 ? "gain" : "loss", { n: Math.abs(gain) })}</p>}
        {Object.keys(targets).length > 0 && (
          <Button kind="text" className="min-h-0! px-0! py-0! text-black!" onClick={() => setTargets({})}>
            {t("resetPlan")}
          </Button>
        )}
      </div>
      <ul className="grid gap-x-10 gap-y-2 md:grid-cols-2">
        {rows.map(({ s, now, target, marks, tally }) => (
          <li key={s.id}>
            <label htmlFor={`plan-${s.id}`} className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{subject(s)}</span>
              <span className="shrink-0 tabular-nums">
                <b>{n(target)}%</b> <span className="text-soft">{t("gotMarks", { a: round(marks), b: s.syllabus_marks })}</span>
              </span>
            </label>
            <div className="relative">
              <input id={`plan-${s.id}`} type="range" min={0} max={100} step={1} value={target} onChange={(e) => setTargets({ ...targets, [s.id]: Number(e.target.value) })} aria-valuetext={`${n(target)}%`} className="slider" style={{ "--at": `${target}%` } as React.CSSProperties} />
              {/* where the learner is now, as soon as the handle has left that place */}
              {Math.abs(target - now) > 4 && <span aria-hidden className="pointer-events-none absolute top-1/2 h-7 w-1.5 -translate-1/2 rounded-sm bg-gold ring-2 ring-edge" style={{ left: `calc(0.875rem + (100% - 1.75rem) * ${now / 100})` }} />}
            </div>
            <p className="-mt-1 text-sm text-soft">{tally ? `${t("now")}: ${n(now)}%` : t("untested")}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
