"use client";
// The parts that make the app Bangladeshi: brand mark, Bangla date, saying of the day, and the metro line.
import { Flag, TrainFront } from "lucide-react";
import { useState } from "react";
import { banglaDate, sayingOf, stationOf, stations } from "@/lib/bangla";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import { cx } from "./ui";

/** Blue field, yellow sun, and a tick for the right answer. */
export function BrandMark() {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className="size-9">
      <rect x="3" y="3" width="58" height="58" rx="14" className="fill-deep stroke-edge" strokeWidth="6" />
      <circle cx="30" cy="32" r="15" className="fill-marker" />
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
      <span className="font-medium text-link">
        {" / "}
        {n(b.day)} {lang === "bn" ? b.name : b.nameEn} {year}
      </span>
    </p>
  );
}

/** Use the original text and credit for the selected language. */
export function Saying() {
  const { t, lang } = useText();
  const [quote, credit] = sayingOf(inputDay(new Date().toISOString()))[lang];
  return (
    <figure lang={lang} className="border-l-4 border-done px-5 py-2">
      <p className="text-sm font-semibold text-link">{t("saying")}</p>
      <blockquote className="mt-2 whitespace-pre-line text-xl leading-relaxed">{quote}</blockquote>
      <figcaption className="mt-2 text-soft">— {credit}</figcaption>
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

/** Metro line 6 as a scale for the expected score: ten marks from station to station. The line
    itself has only pictures. All words stand below it, so they can never lie on each other. */
export function MetroLine({ score, low, high, goal = 120 }: { score: number; low?: number; high?: number; goal?: number }) {
  const { t, n, lang } = useText();
  const here = stationOf(score);
  const name = (i: number) => stations[i][lang];
  const words = { you: `${name(here)}, ${n(Math.round(score))}`, goal: `${name(stationOf(goal))}, ${n(goal)}` };
  return (
    <div>
      <div className="relative mx-5 h-31" role="img" aria-label={`${t("yourStation")}: ${words.you}. ${t("goalStation")}: ${words.goal}`}>
        {/* the likely range, the track, and the way that is done */}
        {low !== undefined && high !== undefined && <span className="absolute top-11 h-9 rounded border-2 border-dashed border-edge" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />}
        <span className="bar absolute inset-x-0 top-13 h-5">
          <span className="block h-full bg-done" style={{ width: at(score) }} />
        </span>
        {stations.map((s, i) => (
          <span key={s.en} className="absolute top-18 h-2 w-0.5 -translate-x-1/2 bg-edge" style={{ left: at(i * 10) }} />
        ))}
        {/* the train of the learner above the track, the flag of the target below it */}
        <span className="absolute top-1 flex -translate-x-1/2 flex-col items-center" style={{ left: at(score) }}>
          <TrainTile />
          <span className="h-2.5 w-1 bg-edge" />
        </span>
        <span className="absolute top-18 flex -translate-x-1/2 flex-col items-center" style={{ left: at(goal) }}>
          <span className="h-2.5 w-1 bg-edge" />
          <FlagTile />
        </span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
        {([[<TrainTile key="you" />, t("yourStation"), words.you], [<FlagTile key="goal" />, t("goalStation"), words.goal]] as const).map(([picture, title, text]) => (
          <li key={title} className="flex items-center gap-3">
            <span aria-hidden>{picture}</span>
            <p className="leading-tight">
              <span className="block text-sm text-soft">{title}</span>
              <b className="font-semibold">{text}</b>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-lg font-semibold">{score >= goal ? t("arrived") : t("nextStation", { n: Math.max(goal - Math.round(score), 1) })}</p>
      <details className="mt-1">
        <summary className="inline-flex min-h-11 items-center font-medium underline decoration-2 underline-offset-4">{t("allStations")}</summary>
        <p className="mb-2 max-w-prose text-soft">{t("lineNote")}</p>
        {/* as many columns as really fit into the box */}
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-5">
          {stations.map((s, i) => (
            <li key={s.en} className={cx("flex justify-between gap-3 border-b-2 border-line px-1 py-1", i === here && "bg-marker font-semibold text-black")}>
              {s[lang]} <span className="tabular-nums">{n(i * 10)}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

const TrainTile = () => (
  <span className="flex size-10 items-center justify-center rounded-md border-3 border-edge bg-marker text-black">
    <TrainFront className="size-6" />
  </span>
);
const FlagTile = () => (
  <span className="flex size-10 items-center justify-center rounded-md border-3 border-edge bg-white text-black">
    <Flag className="size-6" />
  </span>
);
