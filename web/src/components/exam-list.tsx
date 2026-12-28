"use client";
import Link from "next/link";
import { useText } from "@/lib/i18n";
import type { Summary } from "@/lib/types";
import { cx } from "./ui";

/** Finished exams. Each row opens the result. */
export function ExamList({ items }: { items: Summary[] }) {
  const { t, n, date, mode } = useText();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {/* one row per exam: passed or not, kind, date and score */}
      {items.map((s) => (
        <li key={s.id}>
          <Link href={`/result/${s.id}`} className="flex min-h-16 items-center gap-3 py-2 active:bg-sheet">
            <span aria-hidden className={cx("w-13 shrink-0 rounded-md py-1 text-center text-sm font-bold tabular-nums", s.passed ? "bg-good-tint text-good" : "bg-bad-tint text-bad")}>
              {n(Math.round(s.percentage))}%
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{mode(s.mode)}</span>
              <span className="block text-sm text-soft">
                {date(s.submitted_at)}, {t(s.passed ? "passed" : "failed").toLowerCase()}
              </span>
            </span>
            <span className="text-right tabular-nums">
              <span className="block font-bold">{n(s.score)}</span>
              <span className="block text-sm text-soft">/ {n(s.full_marks)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
