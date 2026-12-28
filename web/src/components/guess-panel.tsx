"use client";
import { useText } from "@/lib/i18n";
import type { GuessReport } from "@/lib/types";
import { Meter } from "./bars";
import { percent } from "./ui";

/** The advice of the API and the matching sentence in the dictionary. */
const advice = { keep: "gKeep", narrow: "gNarrow", skip: "gSkip" } as const;

/** Shows whether guessing wins or loses marks for this learner. */
export function GuessPanel({ report: g }: { report: GuessReport }) {
  const { t, n } = useText();
  // too few guesses to say anything
  if (g.advice === "none") return <p className="text-soft">{t("gNone")}</p>;
  // "+5.5" or "−2", with a real minus sign
  const net = (g.net_marks > 0 ? "+" : g.net_marks < 0 ? "−" : "") + n(Math.abs(g.net_marks));
  return (
    <div>
      <p className="font-head text-xl font-bold">{t("gNet", { n: g.guesses, m: net })}</p>
      <p className="mt-1">{t(advice[g.advice])}</p>
      {/* How often guesses and sure answers were right. The yellow mark shows where guessing begins to pay off. */}
      <dl className="mt-4 grid gap-3">
        {([["gGuess", g.guess_accuracy], ["gSure", g.sure_accuracy]] as const).map(([word, share]) => (
          <div key={word}>
            <dt className="flex items-baseline justify-between gap-3">
              {t(word)} <b className="font-head text-2xl tabular-nums">{n(percent(share))}%</b>
            </dt>
            <dd className="relative mt-1">
              <Meter share={share} label={`${t(word)}: ${n(percent(share))}%`} className="h-6!" />
              <span aria-hidden className="absolute -inset-y-1 w-1.5 rounded-sm bg-gold ring-2 ring-edge" style={{ left: `${percent(g.break_even)}%` }} />
            </dd>
          </div>
        ))}
      </dl>
      {/* from which share on guessing pays off */}
      <p className="mt-2 text-sm text-soft">{t("gEven", { n: percent(g.break_even) })}</p>
    </div>
  );
}
