"use client";
// "Should you guess?" A visitor crosses out options and sees at once what a guess is worth.
import { useState } from "react";
import { guessValue } from "@/lib/demo";
import { useText } from "@/lib/i18n";
import { LETTERS, type Letter } from "@/lib/types";
import { cx, useLetter } from "./ui";

export function GuessTrainer() {
  const { t, n } = useText();
  const letter = useLetter();
  const [out, setOut] = useState<Letter[]>([]); // options that are crossed out
  const value = guessValue(out.length);
  const toggle = (l: Letter) => setOut((now) => (now.includes(l) ? now.filter((x) => x !== l) : now.length < 3 ? [...now, l] : now));
  return (
    <div>
      <h3 className="text-2xl">{t("guessTitle")}</h3>
      <p className="mt-1 text-soft">{t("guessText")}</p>
      <div className="mt-4 flex gap-3">
        {LETTERS.map((l) => {
          const gone = out.includes(l);
          return (
            // at least one option always stays, because something must be the answer
            <button key={l} type="button" aria-pressed={gone} aria-label={t("crossOut", { l: letter(l) })} disabled={!gone && out.length === 3} onClick={() => toggle(l)} className={cx("press size-14 rounded-full border-3 border-edge font-head text-xl font-bold", gone ? "bg-card text-soft line-through" : "bg-desh text-black")}>
              {letter(l)}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="mt-4">
        <p className="text-soft">{t("guessOdds", { n: 4 - out.length })}</p>
        <p className={cx("font-head text-2xl font-extrabold", value > 0 ? "text-good" : value < 0 ? "text-bad" : "text-ink")}>{t("guessMean", { m: (value > 0 ? "+" : value < 0 ? "−" : "") + n(Math.abs(value)) })}</p>
        <p className="mt-1">{t((["guess0", "guess1", "guess2", "guess3"] as const)[out.length])}</p>
      </div>
    </div>
  );
}
