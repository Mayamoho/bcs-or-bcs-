"use client";
// Dhaka dates are calendar days. Use UTC arithmetic so device time zones never shift the grid.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import type { Overview } from "@/lib/types";
import { cx } from "./ui";

const isoDay = (day: Date) => day.toISOString().slice(0, 10);

export function StudyCalendar({ days }: { days: Overview["days"] }) {
  const { t, date, lang, n } = useText();
  const today = inputDay(new Date().toISOString());
  const first = isoDay(new Date(Date.parse(today) - 83 * 86400000));
  const [chosen, setChosen] = useState(today);
  const month = chosen.slice(0, 7);
  const [year, number] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, number - 1, 1));
  const offset = (start.getUTCDay() + 1) % 7;
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const work = new Map((days ?? []).map((d) => [d.date, d]));
  const summary = (days ?? []).filter((d) => d.date.startsWith(month) && d.date >= first && d.date <= today);
  const selected = work.get(chosen);
  const description = (day: string) => {
    const item = work.get(day);
    if (!item) return t("dayNone", { d: date(day) });
    const exam = item.exams ? t("dayInfo", { d: date(day), n: item.questions, m: item.minutes }) : date(day);
    return [
      exam,
      item.reads && t("readTotal", { n: item.reads }),
      item.cards && t("cardsTotal", { n: item.cards }),
      item.rounds && t("roundsTotal", { n: item.rounds }),
    ].filter(Boolean).join(" · ");
  };
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const arrow = "inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-sheet disabled:opacity-35";
  return (
    <div>
      <p className="text-sm text-soft">{t("dateNote")}</p>
      <div className="my-3 flex items-center justify-between gap-1">
        <button className={arrow} aria-label={t("lastMonth")} disabled={month <= first.slice(0, 7)} onClick={() => setChosen(isoDay(new Date(Date.UTC(year, number - 1, 0))))}><ChevronLeft /></button>
        <h3 aria-live="polite">{start.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })}</h3>
        <button className="min-h-11 px-1 font-medium text-link underline" onClick={() => setChosen(today)}>{t("todayBtn")}</button>
        <button className={arrow} aria-label={t("nextMonth")} disabled={month >= today.slice(0, 7)} onClick={() => setChosen(isoDay(new Date(Date.UTC(year, number, 1))))}><ChevronRight /></button>
      </div>
      <p className="mb-3 text-center text-sm font-medium">{t("calendarMonth", {
        d: summary.length, r: summary.reduce((sum, d) => sum + (d.reads ?? 0), 0), q: summary.reduce((sum, d) => sum + d.questions, 0), m: summary.reduce((sum, d) => sum + d.minutes, 0),
      })}</p>
      <div className="grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="text-xs text-soft">{weekday.format(Date.UTC(2026, 7, 1 + i))}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const day = isoDay(new Date(Date.UTC(year, number - 1, i + 1)));
          const enabled = day >= first && day <= today;
          return (
            <button key={day} type="button" disabled={!enabled} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-current={day === today ? "date" : undefined} aria-pressed={day === chosen} aria-label={enabled ? description(day) : date(day)}
              onClick={() => setChosen(day)}
              className={cx("relative min-h-11 rounded-md text-sm font-medium tabular-nums disabled:opacity-35",
                day === chosen ? "bg-deep text-white" : work.has(day) ? "bg-marker-tint" : "enabled:hover:bg-sheet",
                day === today && "ring-2 ring-link ring-inset")}>
              {n(i + 1)}
              {work.has(day) && <span aria-hidden className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-current" />}
            </button>
          );
        })}
      </div>
      <div role="status" className="mt-3 rounded-lg bg-sheet p-3">
        <p className="font-semibold">{description(chosen)}</p>
        {!!selected?.exams && <p className="text-sm text-soft">{t("dayExams", { n: selected.exams })}</p>}
      </div>
    </div>
  );
}
