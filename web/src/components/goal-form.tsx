"use client";
// The goal of the learner: exam date, minutes a day and marks. The coach plans with it.
import { useState, type FormEvent } from "react";
import { inputDay } from "@/lib/dates";
import { useText } from "@/lib/i18n";
import type { User } from "@/lib/types";
import { useSaveGoal } from "./planner";
import { Button, Field, fieldError, FormError } from "./ui";

export function GoalForm({ user, onSaved }: { user: User; onSaved: () => void }) {
  const { t, date } = useText();
  const save = useSaveGoal();
  const [today] = useState(() => inputDay(new Date().toISOString())); // in Dhaka
  const days = user.exam_date ? Math.round((Date.parse(user.exam_date) - Date.parse(today)) / 86_400_000) : -1;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    save.mutate({ exam_date: f.exam_date, daily_minutes: Number(f.daily_minutes), target_score: Number(f.target_score) }, { onSuccess: onSaved });
  };
  return (
    <section className="box overflow-hidden">
      <div className="bg-gold px-5 py-4 text-black">
        <h2>{t("goalTitle")}</h2>
        {/* the countdown, as soon as there is a date */}
        {days >= 0 && user.exam_date ? (
          <p className="flex flex-wrap items-baseline gap-x-3">
            <b className="font-head text-4xl leading-tight font-extrabold tabular-nums">{days ? t("daysLeft", { n: days }) : t("examToday")}</b>
            <span>{date(user.exam_date)}</span>
          </p>
        ) : (
          <p>{t("goalText")}</p>
        )}
      </div>
      <form onSubmit={submit} className="grid gap-4 border-t-3 border-edge p-5">
        <Field label={t("examDate")} hint={t("examDateHint")} name="exam_date" type="date" min={today} defaultValue={days >= 0 ? (user.exam_date ?? "") : ""} error={fieldError(save.error, "exam_date")} />
        <div className="grid gap-4 min-[420px]:grid-cols-2">
          <Field label={t("dailyMinutes")} hint={t("dailyHint")} name="daily_minutes" type="number" inputMode="numeric" min={15} max={600} required defaultValue={user.daily_minutes} error={fieldError(save.error, "daily_minutes")} />
          <Field key={user.target_score} label={t("targetScore")} hint={t("targetHint")} name="target_score" type="number" inputMode="numeric" min={40} max={200} required defaultValue={user.target_score} error={fieldError(save.error, "target_score")} />
        </div>
        <FormError error={save.error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" kind="quiet" busy={save.isPending}>
            {t("save")}
          </Button>
          <p role="status" className="font-medium text-good">
            {save.isSuccess && t("saved")}
          </p>
        </div>
      </form>
    </section>
  );
}
