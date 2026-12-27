"use client";
import { useText } from "@/lib/i18n";
import type { GuessReport } from "@/lib/types";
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
      <p className="text-lg font-semibold">{t("gNet", { n: g.guesses, m: net })}</p>
      <p className="mt-1">{t(advice[g.advice])}</p>
      {/* how often guesses and sure answers were right */}
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dd className="text-2xl font-bold tabular-nums">{n(percent(g.guess_accuracy))}%</dd>
          <dt className="text-sm text-soft">{t("gGuess")}</dt>
        </div>
        <div>
          <dd className="text-2xl font-bold tabular-nums">{n(percent(g.sure_accuracy))}%</dd>
          <dt className="text-sm text-soft">{t("gSure")}</dt>
        </div>
      </dl>
      {/* from which share on guessing pays off */}
      <p className="mt-2 text-sm text-soft">{t("gEven", { n: percent(g.break_even) })}</p>
    </div>
  );
}
