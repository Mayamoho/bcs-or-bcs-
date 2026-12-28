"use client";
// Twelve weeks of work at a glance. Each column is a week, and a week starts on Saturday.
import { useState } from "react";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import type { Overview } from "@/lib/types";
import { cx } from "./ui";

const WEEKS = 12;
/** Four shades: the more questions, the darker. */
const shade = (questions: number) => (questions === 0 ? "border-line bg-card" : questions < 20 ? "border-edge bg-done/30" : questions < 60 ? "border-edge bg-done/65" : "border-edge bg-done");

export function StudyCalendar({ days }: { days: Overview["days"] }) {
  const { t, date, lang } = useText();
  const today = inputDay(new Date().toISOString());
  const [chosen, setChosen] = useState(today);
  const work = new Map((days ?? []).map((d) => [d.date, d]));
  const end = new Date(`${today}T00:00:00Z`);
  const weekday = (end.getUTCDay() + 1) % 7; // Saturday is 0
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - weekday - (WEEKS - 1) * 7 + i);
    return d.toISOString().slice(0, 10);
  });
  const info = (d: string) => {
    const w = work.get(d);
    return w ? t("dayInfo", { d: date(d), n: w.questions, m: w.minutes }) : t("dayNone", { d: date(d) });
  };
  const name = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "UTC" });
  return (
    <div>
      <p className="mb-3 text-soft">{t("calendarText", { n: work.size })}</p>
      <div className="grid grid-cols-[2.5rem_1fr] gap-2">
        <div aria-hidden className="grid grid-rows-7 gap-1 text-xs text-soft">
          {cells.slice(0, 7).map((d) => (
            <span key={d} className="flex items-center">
              {name.format(new Date(d))}
            </span>
          ))}
        </div>
        <div className="grid grid-flow-col grid-cols-12 grid-rows-7 gap-1">
          {cells.map((d) =>
            d > today ? (
              <span key={d} />
            ) : (
              <button key={d} type="button" aria-label={info(d)} aria-pressed={d === chosen} onClick={() => setChosen(d)} onMouseEnter={() => setChosen(d)} className={cx("h-6 rounded-sm border-2 sm:h-7", shade(work.get(d)?.questions ?? 0), d === today && "ring-2 ring-ring", d === chosen && "bg-marker!")} />
            ),
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-medium">{info(chosen)}</p>
        <p aria-hidden className="flex items-center gap-1 text-soft">
          {t("less")}
          {[0, 10, 30, 90].map((q) => (
            <span key={q} className={cx("size-5 rounded-sm border-2", shade(q))} />
          ))}
          {t("more")}
        </p>
      </div>
    </div>
  );
}
