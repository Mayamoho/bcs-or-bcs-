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
    <svg aria-hidden viewBox="0 0 64 64" className="size-9">
      <rect x="3" y="3" width="58" height="58" rx="8" className="fill-desh stroke-edge" strokeWidth="6" />
      <circle cx="30" cy="32" r="15" className="fill-sun" />
      <path d="M21 33l7 7 16-17" fill="none" stroke="#000" strokeWidth="6" strokeLinecap="square" />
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
      <span className="font-medium text-leaf">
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
    <figure className="box bg-gold px-5 py-4 text-black">
      <figcaption className="text-sm">{t("saying")}</figcaption>
      <blockquote lang="bn" className="mt-0.5 font-head text-2xl leading-snug font-extrabold">
        {s.bn}
      </blockquote>
      <p className="mt-1">{lang === "bn" ? s.meaning : s.en}</p>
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
        {t("rideAsk")} <b className="font-head text-5xl leading-none font-extrabold tabular-nums">{n(score)}</b>
      </label>
      <input id="ride" type="range" min={0} max={150} value={score} onChange={(e) => setScore(Number(e.target.value))} className="slider mb-3" style={{ "--at": `${(score / 150) * 100}%` } as React.CSSProperties} />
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
      <div className="relative mx-4 h-39 sm:h-34" role="img" aria-label={`${t("yourStation")}: ${name(here)}. ${t("goalStation")}: ${name(GOAL)}, ${n(goal)}`}>
        {/* the likely range, the track, and the way that is done */}
        {low !== undefined && high !== undefined && <span className="absolute top-11 h-9 rounded border-2 border-dashed border-edge" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />}
        <span className="bar absolute inset-x-0 top-13 h-5">
          <span className="block h-full bg-desh" style={{ width: at(score) }} />
        </span>
        {/* one mark for each station; PSC and the goal are longer */}
        {stations.map((s, i) => (
          <span key={s.en} className={cx("absolute w-0.5 -translate-x-1/2 bg-edge", i === PSC || i === GOAL ? "top-13 h-8" : "top-18 h-2")} style={{ left: at(i * 10) }} />
        ))}
        {/* the train of the learner */}
        <span className="absolute top-1 flex -translate-x-1/2 flex-col items-center" style={{ left: at(score) }}>
          <span className="flex size-10 items-center justify-center rounded-md border-3 border-edge bg-sun text-black">
            <TrainFront className="size-6" />
          </span>
          <span className="h-2.5 w-1 bg-edge" />
        </span>
        <span className="absolute top-22 flex -translate-x-1/2 flex-col items-center text-center text-xs leading-tight whitespace-nowrap sm:text-sm" style={{ left: at(PSC * 10) }}>
          <MapPin className="size-4" />
          <b>{name(PSC)}</b>
          <span className="text-soft">{t("pscHere")}</span>
        </span>
        <span className="absolute top-22 right-0 flex max-w-22 flex-col items-end text-right text-xs leading-tight sm:max-w-none sm:text-sm">
          <Landmark className="size-4" />
          <b>{name(GOAL)}</b>
          <span className="text-soft">{t("goalStation")}</span>
        </span>
      </div>
      <p className="mt-3 text-lg">
        {t("yourStation")}: <b>{name(here)}</b>. {score >= goal ? t("arrived") : t("nextStation", { s: name(GOAL), n: Math.ceil(goal - score) })}
      </p>
      <details className="mt-1">
        <summary className="inline-flex min-h-11 items-center font-medium underline decoration-2 underline-offset-4">{t("allStations")}</summary>
        <p className="mb-2 max-w-prose text-soft">{t("lineNote")}</p>
        <ol className="grid grid-cols-2 gap-x-5 sm:grid-cols-4">
          {stations.map((s, i) => (
            <li key={s.en} className={cx("flex justify-between border-b-2 border-line px-1 py-1", i === here && "bg-gold font-semibold text-black")}>
              {s[lang]} <span className="tabular-nums">{n(i * 10)}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
