"use client";
// Bars that show shares: right, wrong and empty answers, progress in the vault, and changes.
import { TrendingDown, TrendingUp } from "lucide-react";
import { useText } from "@/lib/i18n";
import type { Tally } from "@/lib/types";
import { cx, percent } from "./ui";

/** Right, wrong and empty answers in one bar. The yellow mark is the average of earlier exams. */
export function SplitBar({ tally: x, tall }: { tally: Pick<Tally, "correct" | "wrong" | "skipped" | "before">; tall?: boolean }) {
  const { t } = useText();
  const words = [t("rightPlus", { n: x.correct }), t("wrongMinus", { n: x.wrong }), t("emptyZero", { n: x.skipped }), x.before != null && t("before", { n: percent(x.before) })];
  return (
    <span role="img" aria-label={words.filter(Boolean).join(", ")} className={cx("relative block w-full", tall ? "h-7" : "h-5")}>
      <span className="bar flex h-full gap-0.5 bg-edge">
        {x.correct > 0 && <span className="bg-desh" style={{ flexGrow: x.correct }} />}
        {x.wrong > 0 && <span className="striped" style={{ flexGrow: x.wrong }} />}
        {x.skipped > 0 && <span className="bg-line" style={{ flexGrow: x.skipped }} />}
      </span>
      {x.before != null && <span className="absolute -inset-y-1 w-1.5 -translate-x-1/2 rounded-sm bg-gold ring-2 ring-edge" style={{ left: `${percent(x.before)}%` }} />}
    </span>
  );
}

/** What the parts of the bar mean. */
export function SplitLegend({ before }: { before?: boolean }) {
  const { t } = useText();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">
      {([["legendRight", "bg-desh"], ["legendWrong", "striped"], ["legendEmpty", "bg-line"]] as const).map(([word, look]) => (
        <li key={word} className="flex items-center gap-1.5">
          <span aria-hidden className={cx("h-4 w-6 rounded-sm border-2 border-edge", look)} /> {t(word)}
        </li>
      ))}
      {before && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-4 w-1.5 rounded-sm bg-gold ring-2 ring-edge" /> {t("legendBefore")}
        </li>
      )}
    </ul>
  );
}

/** A simple bar: how much of something is done. */
export function Meter({ share, label, className }: { share: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cx("bar block h-4 w-full", className)}>
      <span className="block h-full bg-desh" style={{ width: `${Math.min(Math.max(share, 0), 1) * 100}%` }} />
    </span>
  );
}

/** Better or worse than in earlier exams. Small changes are only luck, so they are not shown. */
export function Change({ tally: x }: { tally: Tally }) {
  const { n } = useText();
  if (x.before == null || Math.abs(x.accuracy - x.before) < 0.05) return null;
  const up = x.accuracy > x.before;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cx("inline-flex items-center gap-1 text-sm font-semibold", up ? "text-good" : "text-bad")}>
      <Icon className="size-4" aria-hidden />
      {up ? "+" : "−"}
      {n(Math.abs(percent(x.accuracy) - percent(x.before)))}%
    </span>
  );
}
