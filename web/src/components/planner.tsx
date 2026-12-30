"use client";
// The way to a target: one slider for the marks, and what each subject has to bring.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { type Leg, legMarks, legOf, nextGoal, route } from "@/lib/stats";
import type { Subject, Tally, User } from "@/lib/types";
import { Button, cx, FormError } from "./ui";

const round = (x: number) => Math.round(x * 10) / 10;
const LOWEST = 40;
const HIGHEST = 200;

/** Saves the goal of the learner. The coach and the metro line use the same numbers. */
export function useSaveGoal() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (goal: Pick<User, "daily_minutes" | "target_score"> & { exam_date: string }) => api<User>("/me/goal", "PUT", goal),
    onSuccess: (u) => cache.setQueryData(["me"], u),
  });
}

export function Planner({ subjects, tallies, user }: { subjects: Subject[]; tallies: Tally[]; user: User }) {
  const { t, n, subject: subjectName } = useText();
  const [target, setTarget] = useState(Math.min(user.target_score, HIGHEST));
  const [own, setOwn] = useState<Record<number, number>>({}); // subject -> goal that the learner has changed
  const save = useSaveGoal();
  const start = subjects.filter((s) => s.syllabus_marks > 0).map((s) => legOf(s.id, s.syllabus_marks, tallies.find((x) => x.subject_id === s.id)));
  const total = (legs: Leg[]) => Math.max(legs.reduce((sum, x) => sum + legMarks(x), 0), 0);
  const now = total(start);
  const easiest = route(start, target);
  const best = total(easiest); // lower than the target only if the target is out of reach
  const legs = easiest.map((x) => ({ ...x, goal: own[x.id] ?? x.goal }));
  const win = (x: Leg) => legMarks(x) - legMarks({ ...x, goal: x.now });
  // The easiest way decides which subjects are in the list. Buttons change numbers, but no row jumps away.
  const chosen = legs.filter((_, i) => easiest[i].goal > easiest[i].now).sort((a, b) => win(easiest.find((x) => x.id === b.id)!) - win(easiest.find((x) => x.id === a.id)!));
  const others = legs.filter((_, i) => easiest[i].goal === easiest[i].now);
  const focus = chosen.find((x) => x.goal > x.now);
  const row = (x: Leg) => <Row key={x.id} leg={x} name={subjects.find((s) => s.id === x.id)!} win={win(x)} onChange={(goal) => setOwn({ ...own, [x.id]: goal })} />;
  return (
    <div>
      <p className="max-w-prose text-lg">{t("plannerText")}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {([["planNow", round(now)], ["planGap", Math.max(0, round(target - now))]] as const).map(([key, value]) => (
          <div key={key} className="rounded-lg bg-sheet p-4">
            <dt className="text-sm text-soft">{t(key)}</dt>
            <dd className="text-3xl font-bold tabular-nums">{n(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="box my-5 overflow-hidden">
        <div className="on-deep bg-deep p-4 text-ink sm:p-5">
          <label htmlFor="target" className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
            {t("wantMarks")}
            <span>
              <b className="font-head text-5xl leading-none font-extrabold tabular-nums">{n(target)}</b> {t("outOf")}
            </span>
          </label>
          <input
            id="target"
            type="range"
            min={LOWEST}
            max={HIGHEST}
            step={1}
            value={target}
            onChange={(e) => {
              setTarget(Number(e.target.value));
              setOwn({}); // another target, another way
            }}
            className="slider"
            style={{ "--at": `${((target - LOWEST) / (HIGHEST - LOWEST)) * 100}%` } as React.CSSProperties}
          />
          {now >= target && <p className="font-medium">{t("routeReached", { a: Math.round(now) })}</p>}
        </div>
        {focus && (
          <div className="grid gap-1 bg-marker-tint p-4">
            <h3>{t("planStart", { s: subjectName(subjects.find((s) => s.id === focus.id)!) })}</h3>
            <p>{t("planChange", { n: focus.goal - focus.now })}</p>
            <Link className="inline-flex min-h-11 items-center font-semibold text-link underline" href={`/search?subject=${focus.id}`}>{t("studySubject")}</Link>
          </div>
        )}
        {chosen.length > 0 && (
          <div className="border-t-3 border-edge">
            <h3 className="px-4 pt-4 text-xl sm:px-5">{t("routeTitle")}</h3>
            <p className="px-4 pb-1 text-soft sm:px-5">{t("routeText")}</p>
            <ol className="divide-y-2 divide-line">{chosen.map(row)}</ol>
          </div>
        )}
        {others.length > 0 && (
          <details className="border-t-3 border-edge">
            <summary className="flex min-h-12 items-center px-4 font-medium text-link underline decoration-2 underline-offset-4 sm:px-5">{t("otherSubjects")}</summary>
            <ul className="divide-y-2 divide-line">{others.map(row)}</ul>
          </details>
        )}
        <div className="px-4 py-2 text-sm text-soft">
          <p>{t("planNote")}</p>
          {Object.keys(own).length > 0 && <button className="min-h-11 font-semibold text-link underline" onClick={() => setOwn({})}>{t("resetPlan")}</button>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-3 border-edge bg-sheet p-4 sm:px-5">
          <p role="status" className="font-head text-xl font-bold">
            {best < target - 1 && !Object.keys(own).length ? t("tooHigh", { n: Math.round(best) }) : t("makes", { n: Math.round(total(legs)) })}
          </p>
          <Button busy={save.isPending} onClick={() => save.mutate({ exam_date: user.exam_date ?? "", daily_minutes: user.daily_minutes, target_score: target })}>
            {t("saveTarget")}
          </Button>
        </div>
      </div>
      <p role="status" className="font-medium text-good empty:hidden">
        {save.isSuccess && user.target_score === target && t("targetSaved", { n: target })}
      </p>
      <FormError error={save.error} />
    </div>
  );
}

/** One subject: right answers out of ten now and later, and the marks this brings. */
function Row({ leg: x, name, win, onChange }: { leg: Leg; name: Subject; win: number; onChange: (goal: number) => void }) {
  const { t, subject } = useText();
  const more = x.goal > x.now;
  const button = "press inline-flex size-11 items-center justify-center rounded-lg border-3 border-edge bg-card disabled:opacity-40";
  const s = subject(name);
  return (
    <li className="grid gap-x-5 gap-y-1.5 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5">
      <div>
        <p className="leading-tight font-semibold">{s}</p>
        <p className="flex flex-wrap items-center gap-x-2">
          <span className="text-soft">{x.tally ? t("nowTen", { n: x.now }) : t("untested")}</span>
          {more && (
            <>
              <ArrowRight className="size-4" aria-hidden /> <b className="font-semibold">{t("goalTen", { n: x.goal })}</b>
            </>
          )}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={t("oneLess", { s })} disabled={!more} onClick={() => onChange(!x.tally && x.goal === 5 ? 0 : x.goal - 1)} className={button}>
          <Minus className="size-5" strokeWidth={3} aria-hidden />
        </button>
        <button type="button" aria-label={t("oneMore", { s })} disabled={x.goal >= 10} onClick={() => onChange(nextGoal(x))} className={button}>
          <Plus className="size-5" strokeWidth={3} aria-hidden />
        </button>
        <span className={cx("ml-2 min-w-24 font-head text-lg font-bold tabular-nums", more ? "text-good" : "text-soft")}>{t("plusMarks", { n: round(win) })}</span>
      </div>
    </li>
  );
}
