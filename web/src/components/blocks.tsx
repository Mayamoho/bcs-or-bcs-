"use client";
// The colour blocks of the design: tiles, folders, shapes and the row of the week.
import { ArrowUpRight, Check, Flame, Star, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useText } from "@/lib/i18n";
import type { WeekDay } from "@/lib/types";
import { cx } from "./ui";

/** The bright colours. Each part of the app has its own, see `areas`. */
export type Tone = "lime" | "mint" | "sky" | "pink" | "orange" | "lilac" | "yellow" | "white";
export const toneClass = (tone: Tone) => `tone tone-${tone}`;

/** Colours for lists such as subjects and exams. The place in the list decides, so a thing keeps its colour. */
const row: Tone[] = ["lilac", "sky", "mint", "orange", "pink", "lime"];
export const toneAt = (i: number) => row[((i % row.length) + row.length) % row.length];

/** A round black badge with an icon. */
export function Badge({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden className={cx("flex size-11 shrink-0 items-center justify-center rounded-full bg-[#0c0912] text-white", className)}>
      <Icon className="size-5.5" />
    </span>
  );
}

/** The arrow in the corner of a tile that opens a page. */
export function Go({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("flex size-10 shrink-0 items-center justify-center rounded-full border-3 border-edge bg-card text-ink", className)}>
      <ArrowUpRight className="size-5" strokeWidth={3} />
    </span>
  );
}

/** A coloured block that opens a page. */
export function Tile({ href, tone, icon, title, children, shape, className }: { href: string; tone: Tone; icon: LucideIcon; title: string; children?: ReactNode; shape?: ShapeName; className?: string }) {
  return (
    <Link href={href} className={cx("box press relative flex flex-col gap-2 overflow-hidden p-4", toneClass(tone), className)}>
      {shape && <Shape name={shape} plain className="absolute -right-6 -bottom-7 size-32" />}
      <span className="relative flex items-start justify-between gap-2">
        <Badge icon={icon} />
        <Go />
      </span>
      <span className="relative mt-auto pt-2 font-head text-xl leading-tight font-extrabold break-words">{title}</span>
      {children && <span className="relative text-sm leading-snug text-soft">{children}</span>}
    </Link>
  );
}

/** A folder with a coloured tab. What lies in it is up to the page. */
export function Folder({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <div className="folder flex">
      <span aria-hidden className={cx("folder-tab", `tone-${tone}`)} />
      <div className={cx("box relative z-1 flex w-full flex-col p-4", className)}>{children}</div>
    </div>
  );
}

/** Simple shapes behind the content. They carry no meaning, so screen readers skip them. */
const shapes = {
  flower: (
    <g>
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <ellipse key={turn} cx="50" cy="24" rx="16" ry="22" transform={`rotate(${turn} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="13" stroke="none" />
    </g>
  ),
  sun: (
    <g>
      <path d="M50 4l9 16 17-8-1 19 19 1-9 16 13 13-18 6 4 18-18-3-5 18-14-13-14 13-5-18-18 3 4-18-18-6L9 48 0 32l19-1-1-19 17 8z" transform="translate(3 -1) scale(.94)" />
    </g>
  ),
  steps: <path d="M4 96V72h23V50h23V28h23V6h23v90z" />,
  bolt: <path d="M58 4L16 56h27l-7 40 46-56H54z" />,
  ring: <path fillRule="evenodd" d="M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92zm0 26a20 20 0 1 1 0 40 20 20 0 0 1 0-40z" />,
};
export type ShapeName = keyof typeof shapes;
/** `plain`: without an outline and very light, for places where text stands on the shape. */
export function Shape({ name, className, fill, plain }: { name: ShapeName; className?: string; fill?: string; plain?: boolean }) {
  return (
    <svg aria-hidden viewBox="-3 -3 106 106" className={cx("pointer-events-none", className)} fill={fill ?? (plain ? "#ffffff52" : "#ffffff80")} stroke={plain ? "none" : "#0c0912"} strokeWidth="3" strokeLinejoin="round">
      {shapes[name]}
    </svg>
  );
}

/** Short names of the days, Sunday first. The browser's own Bangla names are too long for a phone. */
const dayNames = { bn: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };

/** The seven days of this week. A day with some work has a tick, and today is marked in yellow. */
export function WeekStrip({ week, today }: { week: WeekDay[]; today: string }) {
  const { t, lang, date } = useText();
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {week.map((d) => {
        const now = d.date === today;
        return (
          <li key={d.date} aria-label={`${date(d.date)}: ${t(d.done ? "dayWorked" : d.date > today ? "dayComing" : "dayFree")}`} className={cx("flex flex-col items-center gap-1 rounded-full border-3 border-edge px-0.5 pt-2 pb-1", now ? "bg-[#0c0912] text-white" : "bg-card")}>
            <span aria-hidden className="text-xs leading-tight font-semibold">
              {dayNames[lang][new Date(d.date).getUTCDay()]}
            </span>
            <span aria-hidden className={cx("flex size-7 items-center justify-center rounded-full border-2 border-[#0c0912]", d.done ? "bg-marker text-black" : now ? "border-dashed border-white" : "bg-sheet")}>
              {d.done ? now ? <Star className="size-4 fill-black" /> : <Check className="size-4" strokeWidth={4} /> : now ? <Flame className="size-4" /> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
