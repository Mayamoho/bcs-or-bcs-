"use client";
// A small chart made of HTML and SVG. A chart library would be larger than the whole page.
import Link from "next/link";
import { useText } from "@/lib/i18n";
import type { Summary } from "@/lib/types";
import { cx } from "./ui";

/** Scores of the last exams, oldest first. Every mark opens its result: green is passed, red is not. */
export function TrendChart({ exams }: { exams: Summary[] }) {
  const { n, date, mode } = useText();
  const x = (i: number) => (exams.length === 1 ? 50 : (i / (exams.length - 1)) * 100); // percent of the width
  const y = (s: Summary) => 100 - s.percentage; // percent from the top
  const last = exams.length - 1;
  // The box is 100 by 100 units, so every position below is a percentage of its size.
  return (
    <div className="grid grid-cols-[2.5rem_1fr] pt-4 pr-6 pb-2">
      {/* numbers on the left side */}
      <div aria-hidden className="relative text-sm text-soft">
        {[100, 50, 0].map((v) => (
          <span key={v} className="absolute right-2 -translate-y-1/2 tabular-nums" style={{ top: `${100 - v}%` }}>
            {n(v)}%
          </span>
        ))}
      </div>
      <div className="relative h-48">
        {/* five thin lines for 0, 25, 50, 75 and 100 percent */}
        {[0, 25, 50, 75, 100].map((v) => (
          <span key={v} aria-hidden className={cx("absolute inset-x-0", v === 0 ? "border-t-3 border-edge" : "border-t-2 border-line")} style={{ top: `${v}%` }} />
        ))}
        {/* the line that connects all points */}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <polyline points={exams.map((s, i) => `${x(i)},${y(s)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* one point per exam; a tap opens its result */}
        {exams.map((s, i) => (
          <Link key={s.id} href={`/result/${s.id}`} aria-label={`${mode(s.mode)}, ${date(s.submitted_at)}, ${n(s.percentage)}%`} className="group absolute flex size-7 -translate-1/2 items-center justify-center" style={{ left: `${x(i)}%`, top: `${y(s)}%` }}>
            <span className={cx("rounded-sm border-2 border-edge group-hover:size-5 group-focus-visible:size-5", exams.length > 12 ? "size-3" : "size-4", s.passed ? "bg-desh" : "bg-sun")} />
            {/* the newest value is always visible, the others on hover or focus */}
            {i === last && <span className="absolute bottom-7 rounded border-2 border-edge bg-gold px-1.5 text-sm font-bold text-black group-hover:hidden">{n(s.percentage)}%</span>}
            <span className={`pointer-events-none absolute bottom-7 z-10 hidden rounded bg-ink px-2.5 py-1.5 text-sm leading-tight whitespace-nowrap text-card group-hover:block group-focus-visible:block ${i < exams.length / 3 ? "left-0" : i > (exams.length * 2) / 3 ? "right-0" : ""}`}>
              <b>{n(s.percentage)}%</b> {mode(s.mode)}
              <br />
              {date(s.submitted_at)}
            </span>
          </Link>
        ))}
      </div>
      {/* first and last date; every point shows its own date on hover */}
      <p aria-hidden className="col-start-2 mt-3 flex justify-between text-sm text-soft">
        <span>{date(exams[0].submitted_at)}</span>
        {last > 0 && <span>{date(exams[last].submitted_at)}</span>}
      </p>
    </div>
  );
}
