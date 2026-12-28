"use client";
// Explains with two sliders why guessing matters in an exam with negative marking.
import { useId, useState } from "react";
import { guessValue } from "@/lib/demo";
import { useText } from "@/lib/i18n";
import { cx } from "./ui";

export function GuessLab() {
  const { t, n } = useText();
  const id = useId();
  const [unsure, setUnsure] = useState(40); // questions without a sure answer
  const [out, setOut] = useState(2); // options that can be ruled out
  const marks = Math.round(unsure * guessValue(out) * 10) / 10;
  const verdict = out === 0 ? "labVerdict0" : out === 1 ? "labVerdict1" : "labVerdict2";
  const sliders = [
    { key: "unsure", label: t("labUnsure"), value: unsure, set: setUnsure, max: 80, step: 5 },
    { key: "out", label: t("labRule"), value: out, set: setOut, max: 3, step: 1 },
  ];
  return (
    <div>
      <p className="max-w-prose">{t("whyGuessText")}</p>
      <div className="mt-4 grid gap-4 box p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8">
        <div>
          {sliders.map((s) => (
            <div key={s.key}>
              <label htmlFor={`${id}-${s.key}`} className="flex justify-between gap-3">
                {s.label} <b className="font-head text-xl tabular-nums">{n(s.value)}</b>
              </label>
              <input id={`${id}-${s.key}`} type="range" min={0} max={s.max} step={s.step} value={s.value} onChange={(e) => s.set(Number(e.target.value))} className="slider" style={{ "--at": `${(s.value / s.max) * 100}%` } as React.CSSProperties} />
            </div>
          ))}
        </div>
        <div role="status" className="sm:w-52">
          <p className="text-sm text-soft">{t("labResult")}</p>
          <p className={cx("font-head text-5xl leading-tight font-extrabold tabular-nums", marks > 0 ? "text-good" : marks < 0 ? "text-bad" : "text-ink")}>
            {marks > 0 ? "+" : marks < 0 ? "−" : ""}
            {n(Math.abs(marks))}
          </p>
          <p className="font-medium">{t(verdict)}</p>
        </div>
      </div>
    </div>
  );
}
