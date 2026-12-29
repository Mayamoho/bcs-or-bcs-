"use client";
// Studying day after day: the number, this week, the badges and twelve weeks at a glance.
import { useQuery } from "@tanstack/react-query";
import { Flame, Lock, Share2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import { useStreak } from "@/lib/session";
import type { Overview } from "@/lib/types";
import { Shape, toneAt, toneClass, WeekStrip } from "./blocks";
import { StudyCalendar } from "./calendar";
import { StartButton } from "./start";
import { Button, cx, Load } from "./ui";

/** The same steps as in the API (streak.go). The API says which of them are earned. */
const steps = [3, 7, 14, 30, 60, 100, 200, 365];

export function StreakPage() {
  const { t, n } = useText();
  const streak = useStreak();
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/analytics/overview") });
  return (
    <Load query={streak}>
      {(s) => (
        <>
          <h1 className="sr-only">{t("streakNav")}</h1>
          <section className={cx("box relative overflow-hidden p-5 text-center sm:p-8", toneClass("orange"))}>
            <Shape name="sun" className="absolute -bottom-16 -left-14 size-52" fill="#ffd91f" />
            <Shape name="flower" className="absolute -top-12 -right-12 size-44" fill="#ff9dd8" />
            <div className="relative">
              <Flame className="mx-auto size-20 fill-[#ff7a2f] sm:size-24" strokeWidth={1.75} aria-hidden />
              <p className="-mt-2">
                <span className="figure font-head text-8xl leading-none font-extrabold sm:text-9xl">{n(s.current)}</span>
                <span className="mt-1 block font-head text-2xl font-extrabold">{t("streakBig")}</span>
              </p>
              <p className="mx-auto mt-2 max-w-md text-lg">{t(s.today ? "streakToday" : s.current ? "streakOpen" : "readyFirst")}</p>
              <div className="mx-auto mt-5 max-w-lg rounded-xl border-3 border-edge bg-white/70 p-3">
                <WeekStrip week={s.week} today={inputDay(new Date().toISOString())} />
              </div>
              <div className="mt-5 flex flex-wrap items-start justify-center gap-4">
                {!s.today && <StartButton body={{ mode: "daily_practice" }}>{t("miniStartShort")}</StartButton>}
                {s.current > 0 && <ShareButton text={t("shareText", { n: s.current })} />}
              </div>
            </div>
          </section>

          <dl className="mt-6 grid grid-cols-2 gap-5">
            {([["longest", s.longest, "lime"], ["totalDays", s.total, "sky"]] as const).map(([word, value, tone]) => (
              <div key={word} className={cx("box flex flex-col-reverse justify-end p-4", toneClass(tone))}>
                <dt className="leading-tight">{t(word)}</dt>
                <dd className="font-head text-5xl leading-none font-extrabold tabular-nums">{n(value)}</dd>
              </div>
            ))}
          </dl>

          <section className="mt-10">
            <h2>{t("badges")}</h2>
            {s.next > 0 && <p className="mt-1 text-soft">{t("nextBadge", { n: s.next - s.current })}</p>}
            <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-4">
              {steps.map((step, i) => {
                const earned = s.badges.includes(step);
                return (
                  <li key={step} className={cx("flex flex-col items-center gap-2 rounded-xl border-3 p-3 text-center", earned ? cx("border-edge", toneClass(toneAt(i))) : "border-dashed border-edge bg-card text-soft")}>
                    <span aria-hidden className={cx("flex size-14 items-center justify-center rounded-full border-3 border-edge font-head text-xl leading-none font-extrabold", earned ? "bg-marker text-black" : "bg-sheet")}>
                      {earned ? n(step) : <Lock className="size-5" />}
                    </span>
                    <span className="text-sm leading-tight font-semibold">
                      {t("days", { n: step })}
                      {!earned && <span className="block font-normal">{t("badgeOpen")}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="box mt-10 p-5">
            <h2 className="mb-1">{t("calendar")}</h2>
            <Load query={overview}>{(o) => <StudyCalendar days={o.days} />}</Load>
          </section>
          <p className="mt-6 max-w-prose text-soft">{t("streakRule")}</p>
        </>
      )}
    </Load>
  );
}

/** Opens the share menu of the phone. Without one, the sentence goes to the clipboard. */
function ShareButton({ text }: { text: string }) {
  const { t } = useText();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {
      // the learner closed the menu, or the browser forbids it: nothing to do
    }
  };
  return (
    <Button kind="quiet" onClick={() => void share()}>
      <Share2 className="size-5" aria-hidden /> {t(copied ? "copied" : "shareStreak")}
    </Button>
  );
}
