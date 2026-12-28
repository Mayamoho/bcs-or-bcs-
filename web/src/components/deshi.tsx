"use client";
// The parts that make the app Bangladeshi: brand mark, Bangla date, saying of the day, and the metro line.
import { Landmark, MapPin, TrainFront } from "lucide-react";
import { useState } from "react";
import { banglaDate, GOAL, PSC, sayingOf, stationOf, stations } from "@/lib/bangla";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import { cx } from "./ui";

/** Green field, red sun, and a tick for the right answer. */
export function BrandMark() {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className="size-8">
      <rect width="64" height="64" rx="14" className="fill-desh" />
      <circle cx="29" cy="32" r="15" className="fill-sun" />
      <path d="M22 33l6 6 13-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** "সোমবার, ২৮ ডিসেম্বর ২০২৬, ১৩ পৌষ ১৪৩৩" */
export function Today() {
  const { lang, n } = useText();
  const now = new Date();
  const b = banglaDate(inputDay(now.toISOString())); // the date in Dhaka
  const year = lang === "bn" ? n(b.year).replaceAll(",", "") : b.year;
  return (
    <p className="text-soft">
      {now.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka", weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      <span className="text-desh">
        {" / "}
        {n(b.day)} {lang === "bn" ? b.name : b.nameEn} {year}
      </span>
    </p>
  );
}

/** A proverb with its meaning. Another one every day. */
export function Saying() {
  const { t, lang } = useText();
  const s = sayingOf(inputDay(new Date().toISOString()));
  return (
    <figure className="rounded-xl bg-gold-tint px-5 py-4">
      <figcaption className="text-sm text-soft">{t("saying")}</figcaption>
      <blockquote lang="bn" className="mt-0.5 font-sign text-2xl leading-relaxed text-deep">
        {s.bn}
      </blockquote>
      <p>{lang === "bn" ? s.meaning : s.en}</p>
    </figure>
  );
}

/** For visitors: they set a score and see the station. */
export function RideDemo() {
  const { t, n } = useText();
  const [score, setScore] = useState(85);
  return (
    <div>
      <label htmlFor="ride" className="flex items-baseline justify-between gap-3 text-lg">
        {t("rideAsk")} <b className="text-3xl tabular-nums">{n(score)}</b>
      </label>
      <input id="ride" type="range" min={0} max={150} value={score} onChange={(e) => setScore(Number(e.target.value))} className="slider mb-3 [--track:linear-gradient(90deg,var(--color-gold)_var(--at),rgb(255_255_255/0.25)_var(--at))]" style={{ "--at": `${(score / 150) * 100}%` } as React.CSSProperties} />
      <MetroLine score={score} />
    </div>
  );
}

/** The place of a score on the line, in percent. The last station stands for 150 marks. */
const at = (score: number) => `${(Math.min(Math.max(score, 0), 150) / 150) * 100}%`;

/** Metro line 6 as a scale for the expected score: ten marks from station to station. */
export function MetroLine({ score, low, high }: { score: number; low?: number; high?: number }) {
  const { t, n, lang } = useText();
  const here = stationOf(score);
  const goal = GOAL * 10;
  const name = (i: number) => stations[i][lang];
  return (
    <div>
      <div className="relative mx-3 h-32" role="img" aria-label={`${t("yourStation")}: ${name(here)}. ${t("goalStation")}: ${name(GOAL)}, ${n(goal)}`}>
        {/* the track, the way that is done, and the likely range */}
        <span className="absolute inset-x-0 top-14 h-2 rounded bg-white/25" />
        {low !== undefined && high !== undefined && <span className="absolute top-12.5 h-5 rounded bg-white/20" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />}
        <span className="absolute left-0 top-14 h-2 rounded bg-gold" style={{ width: at(score) }} />
        {/* one mark for each station; PSC and the goal are larger */}
        {stations.map((s, i) => (
          <span key={s.en} className={cx("absolute top-13 h-4 -translate-x-1/2 rounded-sm", i === PSC || i === GOAL ? "w-1.5 bg-white" : "w-1", i <= here ? "bg-gold" : "bg-white/70")} style={{ left: at(i * 10) }} />
        ))}
        {/* the train of the learner */}
        <span className="absolute top-2 flex -translate-x-1/2 flex-col items-center" style={{ left: at(score) }}>
          <span className="flex size-9 items-center justify-center rounded-lg border-2 border-white bg-sun text-white">
            <TrainFront className="size-5" />
          </span>
          <span className="h-3 w-0.5 bg-white" />
        </span>
        <span className="absolute top-19 flex -translate-x-1/2 flex-col items-center text-center text-xs leading-tight whitespace-nowrap" style={{ left: at(PSC * 10) }}>
          <MapPin className="size-4" />
          {name(PSC)}
          <span className="text-white/80">{t("pscHere")}</span>
        </span>
        <span className="absolute top-19 right-0 flex flex-col items-end text-right text-xs leading-tight whitespace-nowrap">
          <Landmark className="size-4" />
          {name(GOAL)}
          <span className="text-white/80">{t("goalStation")}</span>
        </span>
      </div>
      <p className="mt-1">
        {t("yourStation")}: <b>{name(here)}</b>. {score >= goal ? t("arrived") : t("nextStation", { s: name(GOAL), n: Math.ceil(goal - score) })}
      </p>
      <details className="mt-1 text-sm">
        <summary className="inline-flex min-h-11 items-center underline underline-offset-4">{t("allStations")}</summary>
        <p className="mb-2 max-w-prose text-white/90">{t("lineNote")}</p>
        <ol className="grid grid-cols-2 gap-x-5 sm:grid-cols-4">
          {stations.map((s, i) => (
            <li key={s.en} className={cx("flex justify-between border-b border-white/20 py-1", i === here && "font-bold text-gold")}>
              {s[lang]} <span className="tabular-nums">{n(i * 10)}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
