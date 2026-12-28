"use client";
import Link from "next/link";
import { useText } from "@/lib/i18n";
import type { Summary } from "@/lib/types";
import { cx } from "./ui";

/** Finished exams. Each row opens the result. */
export function ExamList({ items }: { items: Summary[] }) {
  const { t, n, date, mode } = useText();
  return (
    <ul className="box divide-y-2 divide-edge overflow-hidden">
      {/* one row per exam: passed or not, kind, date and score */}
      {items.map((s) => (
        <li key={s.id}>
          <Link href={`/result/${s.id}`} className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-sheet sm:px-4">
            <span aria-hidden className={cx("w-15 shrink-0 rounded border-2 border-edge py-1 text-center font-head font-bold text-black tabular-nums", s.passed ? "bg-hit" : "bg-miss")}>
              {n(Math.round(s.percentage))}%
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{mode(s.mode)}</span>
              <span className="block text-sm text-soft">
                {date(s.submitted_at)}, {t(s.passed ? "passed" : "failed").toLowerCase()}
              </span>
            </span>
            <span className="text-right tabular-nums">
              <span className="block font-head text-xl leading-tight font-bold">{n(s.score)}</span>
              <span className="block text-sm text-soft">/ {n(s.full_marks)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
