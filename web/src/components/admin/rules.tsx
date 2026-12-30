"use client";
// Exam rules and limits. An admin changes them here, without a new release.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ExamConfig, Setting } from "@/lib/types";
import { Button, Field, fieldError, FormError, Load } from "../ui";
import { orNull, PageHead, readForm, useSave } from "./parts";

/** One form per kind of exam, and one per single setting. */
export function Rules() {
  const configs = useQuery({ queryKey: ["admin", "configs"], queryFn: () => api<ExamConfig[]>("/admin/exam-configs") });
  const settings = useQuery({ queryKey: ["admin", "settings"], queryFn: () => api<Setting[]>("/admin/settings") });
  return (
    <>
      <PageHead title="Exam rules and limits" />
      <p className="mb-5 max-w-prose text-soft">Changes apply to exams that start from now on. Running exams keep the rules they started with.</p>
      <Load query={configs}>
        {(list) => (
          <div className="grid gap-6 xl:grid-cols-2">
            {list.map((c) => (
              <RuleForm key={c.mode} config={c} />
            ))}
          </div>
        )}
      </Load>
      <h2 className="mt-10 mb-4">Other limits</h2>
      <Load query={settings}>
        {(list) => (
          <div className="grid gap-6 xl:grid-cols-2">
            {list.map((s) => (
              <SettingForm key={s.key} setting={s} />
            ))}
          </div>
        )}
      </Load>
    </>
  );
}

/** All rules of one kind of exam. */
function RuleForm({ config: c }: { config: ExamConfig }) {
  const save = useSave();
  const [preview, setPreview] = useState({ count: c.question_count, minutes: c.duration_seconds / 60, right: c.marks_correct_x100 / 100, wrong: c.marks_wrong_x100 / 100, pass: c.pass_percent });
  // the problem of one field, if the API found one
  const error = (name: string) => fieldError(save.error, name);
  return (
    <form
      className="grid box gap-4 p-5"
      onChange={(e) => {
        const data = new FormData(e.currentTarget);
        const num = (key: string) => Number(data.get(key));
        setPreview({ count: num("question_count"), minutes: num("minutes"), right: num("correct"), wrong: num("wrong"), pass: num("pass_percent") });
      }}
      onSubmit={(e) => {
        const f = readForm(e);
        save.mutate({
          path: `/admin/exam-configs/${c.mode}`,
          body: {
            title: f.title,
            question_count: Number(f.question_count),
            // people type minutes, the API stores seconds
            duration_seconds: Math.round(Number(f.minutes) * 60),
            marks_correct_x100: Math.round(Number(f.correct) * 100), // whole numbers avoid rounding errors
            marks_wrong_x100: Math.round(Number(f.wrong) * 100),
            pass_percent: Number(f.pass_percent),
            // an empty box means "no limit"
            free_daily_limit: orNull(f.free),
            pro_daily_limit: orNull(f.pro),
          },
        });
      }}
    >
      <output className="rounded-lg bg-sheet p-3 text-sm">
        {preview.count > 0 && preview.right > 0 && preview.minutes > 0 ? (
          <>{Number((preview.count * preview.right).toFixed(2))} marks · Pass at {Number((preview.count * preview.right * preview.pass / 100).toFixed(3))} · {Math.round(preview.minutes * 60 / preview.count)} seconds per question · Wrong −{preview.wrong}</>
        ) : "Enter a positive question count, duration and mark per correct answer."}
      </output>
      <Field label="Name" name="title" defaultValue={c.title} error={error("title")} className="font-semibold" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Questions" name="question_count" type="number" min={c.mode === "custom" ? 5 : 1} max={c.mode === "custom" ? 100 : 200} defaultValue={c.question_count} error={error("question_count")} />
        <Field label="Minutes" name="minutes" type="number" min={1} step="any" defaultValue={c.duration_seconds / 60} error={error("duration_seconds")} />
        <Field label="Pass mark in %" name="pass_percent" type="number" min={0} max={100} defaultValue={c.pass_percent} error={error("pass_percent")} />
        <Field label="Marks per correct" name="correct" type="number" min={0} step="0.01" defaultValue={c.marks_correct_x100 / 100} error={error("marks_correct_x100")} />
        <Field label="Minus per wrong" name="wrong" type="number" min={0} step="0.01" defaultValue={c.marks_wrong_x100 / 100} error={error("marks_wrong_x100")} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Free: exams per day" name="free" type="number" min={0} defaultValue={c.free_daily_limit ?? ""} hint="0 means Pro only. Empty means no limit." error={error("free_daily_limit")} />
        <Field label="Pro: exams per day" name="pro" type="number" min={0} defaultValue={c.pro_daily_limit ?? ""} hint="Empty means no limit." error={error("pro_daily_limit")} />
      </div>
      <FormError error={save.error} />
      <Saved save={save} />
    </form>
  );
}

/** One single number, for example the AI requests per day. */
function SettingForm({ setting: s }: { setting: Setting }) {
  const save = useSave();
  return (
    <form
      className="grid box gap-4 p-5"
      onSubmit={(e) => {
        const f = readForm(e);
        save.mutate({ path: `/admin/settings/${s.key}`, body: { value: Number(f.value) } });
      }}
    >
      <Field label={s.description} name="value" type="number" min={0} defaultValue={s.value} error={fieldError(save.error, "value")} />
      <Saved save={save} />
    </form>
  );
}

/** The save button with a short "Saved" next to it. */
function Saved({ save }: { save: { isPending: boolean; isSuccess: boolean } }) {
  return (
    <div className="flex items-center gap-3">
      <Button type="submit" kind="quiet" busy={save.isPending}>
        Save
      </Button>
      <span role="status" className="text-good">
        {save.isSuccess && "Saved"}
      </span>
    </div>
  );
}
