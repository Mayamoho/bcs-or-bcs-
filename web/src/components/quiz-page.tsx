"use client";
// Build your own quiz: which questions, which subjects, how many and how fast.
import { Bookmark, Crown, Library, Repeat, ScrollText, Sparkles, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { quizSizes, fromVault, minutesOf, paces, quizBody, sources, type Source } from "@/lib/quiz";
import { useExams, useSubjects, useSubscription } from "@/lib/session";
import type { ModeStatus, Subject } from "@/lib/types";
import { QuestionCount } from "./question-count";
import { Shape } from "./blocks";
import { StartButton } from "./start";
import { cx, LinkButton, Load } from "./ui";

const icons: Record<Source, LucideIcon> = { all: Library, past: ScrollText, new: Sparkles, mistakes: Repeat, saved: Bookmark };

export function QuizPage() {
  const { t } = useText();
  const exams = useExams();
  const subjects = useSubjects();
  return (
    <>
      <h1>{t("quizTitle")}</h1>
      <p className="mt-2 max-w-prose text-lg">{t("quizIntro")}</p>
      <Load query={exams}>
        {(modes) => {
          const own = modes.find((m) => m.mode === "custom");
          const vault = modes.find((m) => m.mode === "vault_retry");
          if (!own || !vault) return null; // an admin may remove a mode
          return <Builder own={own} vault={vault} subjects={(subjects.data ?? []).filter((s) => s.questions > 0)} />;
        }}
      </Load>
    </>
  );
}

function Builder({ own, vault, subjects }: { own: ModeStatus; vault: ModeStatus; subjects: Subject[] }) {
  const { t, n, subject } = useText();
  const free = !useSubscription().data?.is_pro;
  const [from, setFrom] = useState<Source>("all");
  const [only, setOnly] = useState<number[]>([]); // subjects; none means all
  const [requested, setCount] = useState(10);
  const [pace, setPace] = useState<keyof typeof paces>("exam");
  const mode = fromVault(from) ? vault : own;
  const most = free && mode === own ? Math.min(100, own.question_count) : 100;
  const count = Math.min(requested, most);
  const duration = Math.max(60, count * paces[pace]);
  const toggle = (id: number) => setOnly(only.includes(id) ? only.filter((x) => x !== id) : [...only, id]);
  return (
    <div className="mt-7 grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid gap-8">
        <Group title={t("quizFrom")}>
          {sources.map((s) => (
            <Choice key={s} type="radio" name="from" on={from === s} locked={vault.pro_only && fromVault(s)} onPick={() => setFrom(s)} icon={icons[s]}>
              {t(`q_${s}`)}
            </Choice>
          ))}
        </Group>
        <Group title={t("quizSubjects")} hint={t("quizSubjectsHint")}>
          {subjects.map((s) => (
            <Choice key={s.id} type="checkbox" name="subject" on={only.includes(s.id)} onPick={() => toggle(s.id)}>
              {subject(s)}
            </Choice>
          ))}
        </Group>
        <Group title={t("quizCount")}>
          {quizSizes(most).map((c) => (
            <Choice key={c} type="radio" name="count" on={count === c} locked={c > most} onPick={() => setCount(c)}>
              {n(c)}
            </Choice>
          ))}
        </Group>
        <div className="max-w-xs">
          <QuestionCount label={t("exactCount")} min={5} max={most} value={count} onChange={setCount} />
        </div>
        <Group title={t("quizPace")}>
          {(Object.keys(paces) as (keyof typeof paces)[]).map((p) => (
            <Choice key={p} type="radio" name="pace" on={pace === p} onPick={() => setPace(p)}>
              {t(`pace_${p}`, { n: paces[p] })}
            </Choice>
          ))}
        </Group>
        {most < 100 && <p className="text-soft">{t("quizPro", { n: own.question_count })}</p>}
      </div>
      {/* the quiz in one sentence and the button; it stays in view on a computer */}
      <section className="box overflow-hidden lg:sticky lg:top-6">
        <div className="on-deep relative grid justify-items-start gap-4 overflow-hidden bg-deep p-5 text-ink sm:p-6">
          <Shape name="bolt" className="absolute -top-6 -right-6 size-32" fill="#caf53e" />
          <h2 className="relative pr-24 text-3xl" aria-live="polite">
            {duration % 60 === 0
              ? t("quizSum", { q: count, m: minutesOf(count, paces[pace]) })
              : <>{n(count)} {t("questions")} · {t("challengeSeconds", { m: Math.floor(duration / 60), s: duration % 60 })}</>}
          </h2>
          <p className="relative">
            {[t(`q_${from}`), ...(only.length ? subjects.filter((s) => only.includes(s.id)).map(subject) : [t("anySubject")])].join(", ")}
          </p>
          <StartArea mode={mode}>
            <StartButton body={quizBody(from, only, count, paces[pace])}>{t("quizStart")}</StartButton>
          </StartArea>
          <p className="text-sm text-soft">{t("quizShort")}</p>
        </div>
      </section>
    </div>
  );
}

/** The start button, or what stands in its way: a quiz that is running, or the daily limit. */
export function StartArea({ mode, children }: { mode?: ModeStatus; children: React.ReactNode }) {
  const { t } = useText();
  if (mode?.running_attempt_id)
    return (
      <div className="relative grid justify-items-start gap-3">
        <p>{t("quizRunning")}</p>
        <LinkButton href={`/exam/${mode.running_attempt_id}`}>{t("continue")}</LinkButton>
      </div>
    );
  if (mode?.remaining_today === 0)
    return (
      <div className="relative grid justify-items-start gap-3">
        <p>{t("noneLeft")}</p>
        <LinkButton href="/pricing" kind="quiet">
          {t("goPro")}
        </LinkButton>
      </div>
    );
  return (
    <div className="relative grid justify-items-start gap-2">
      {children}
      {mode?.remaining_today != null && <p className="text-sm">{t("leftToday", { n: mode.remaining_today })}</p>}
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-head text-2xl leading-tight font-extrabold">{title}</legend>
      {hint && <p className="text-soft">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2.5">{children}</div>
    </fieldset>
  );
}

/** A round button that stays chosen. Below it is a real radio button or check box, so the keyboard
    and screen readers work as usual. A locked one leads to nothing and says "Pro". */
function Choice({ type, name, on, locked, onPick, icon: Icon, children }: { type: "radio" | "checkbox"; name: string; on: boolean; locked?: boolean; onPick: () => void; icon?: LucideIcon; children: React.ReactNode }) {
  const { t } = useText();
  return (
    <label
      className={cx(
        "inline-flex min-h-11 items-center gap-2 rounded-full border-3 border-edge px-4 leading-tight font-semibold has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        on ? "bg-ink text-card" : locked ? "border-dashed bg-sheet text-soft" : "cursor-pointer bg-card hover:bg-sheet",
      )}
    >
      <input type={type} name={name} className="sr-only" checked={on} disabled={locked} onChange={onPick} />
      {Icon && <Icon className="size-4.5 shrink-0" aria-hidden />}
      {children}
      {locked && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0c0912] px-2 text-xs leading-5 text-white">
          <Crown className="size-3" aria-hidden /> {t("pro")}
        </span>
      )}
    </label>
  );
}
