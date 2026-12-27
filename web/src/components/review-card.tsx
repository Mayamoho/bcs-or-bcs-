"use client";
// One answered question after the exam, with the AI explanation and the report form.
import { useMutation } from "@tanstack/react-query";
import { Lock, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { LETTERS, type AiAnswer, type Explanation, type ReviewItem } from "@/lib/types";
import { Bubble, Button, cx, Dialog, FormError, LinkButton, Select, TextArea, useLetter } from "./ui";

export function ReviewCard({ item: r, attemptId, isPro, forAdmin }: { item: ReviewItem; attemptId: string; isPro: boolean; forAdmin?: boolean }) {
  const { t, n, lang, subject } = useText();
  const letter = useLetter();
  const [reporting, setReporting] = useState(false);
  const missed = r.selected_option !== r.correct_option;
  const explain = useMutation({ mutationFn: () => api<AiAnswer<Explanation>>("/ai/explain", "POST", { attempt_id: attemptId, position: r.position, language: lang }) });
  return (
    <article className="rounded-xl border border-line p-4 sm:p-5">
      <p className="text-sm text-soft">
        {n(r.position)}. {subject(r)}, {r.topic}
      </p>
      <h3 className="mt-1 mb-3 text-lg whitespace-pre-line">{r.body}</h3>
      <ul className="grid gap-1.5">
        {LETTERS.map((l) => {
          const right = l === r.correct_option;
          const mine = l === r.selected_option;
          return (
            <li key={l} className={cx("flex items-center gap-3 rounded-full py-1 pr-4 pl-1", right && "bg-good-tint", mine && !right && "bg-bad-tint")}>
              <Bubble tone={right ? "good" : mine ? "bad" : "empty"} size="size-8" className="text-sm">
                {right ? "✓" : mine ? "✕" : letter(l)}
              </Bubble>
              <span className="min-w-0 flex-1 break-words">{r.options[l]}</span>
              {(right || mine) && <span className={cx("shrink-0 text-sm font-medium", right ? "text-good" : "text-bad")}>{t(mine ? "yourAnswer" : "rightAnswer")}</span>}
            </li>
          );
        })}
      </ul>
      {r.selected_option === null && <p className="mt-2 text-sm text-soft">{t("noAnswer")}</p>}
      {r.explanation && <p className="mt-3 max-w-prose whitespace-pre-line">{r.explanation}</p>}

      {!forAdmin && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {missed && !explain.data && (isPro ? (
            <Button busy={explain.isPending} onClick={() => explain.mutate()}>
              {!explain.isPending && <Sparkles className="size-5" aria-hidden />}
              {t(explain.isPending ? "explaining" : "explain")}
            </Button>
          ) : (
            <LinkButton href="/pricing" kind="quiet">
              <Lock className="size-4" aria-hidden />
              {t("explain")}
            </LinkButton>
          ))}
          <button type="button" onClick={() => setReporting(true)} className="min-h-11 px-2 text-soft underline underline-offset-4">
            {t("report")}
          </button>
        </div>
      )}
      <div className="mt-3 empty:hidden">
        <FormError error={explain.error} />
      </div>
      {explain.data && <ExplanationBox answer={explain.data} />}
      {reporting && <ReportDialog questionId={r.question_id} onClose={() => setReporting(false)} />}
    </article>
  );
}

function ExplanationBox({ answer }: { answer: AiAnswer<Explanation> }) {
  const { t } = useText();
  const e = answer.content;
  const parts = [["whyCorrect", e.why_correct], ["whyWrong", e.why_wrong], ["example", e.example], ["tip", e.memory_tip]] as const;
  return (
    <section aria-live="polite" className="mt-2 rounded-xl bg-sheet p-4">
      <p className="text-lg font-semibold">{e.summary}</p>
      <dl className="mt-2 grid gap-2.5">
        {parts
          .filter(([, text]) => text)
          .map(([title, text]) => (
            <div key={title}>
              <dt className="font-semibold text-print">{t(title)}</dt>
              <dd className="max-w-prose whitespace-pre-line">{text}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-3 text-sm text-soft">{t(answer.origin === "gemini" ? "byGemini" : "byCoach")}</p>
    </section>
  );
}

const reasons = ["wrong_answer", "typo", "outdated", "unclear"] as const;

function ReportDialog({ questionId, onClose }: { questionId: number; onClose: () => void }) {
  const { t } = useText();
  const send = useMutation({ mutationFn: (body: Record<string, FormDataEntryValue>) => api(`/questions/${questionId}/report`, "POST", body) });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send.mutate(Object.fromEntries(new FormData(e.currentTarget)));
  };
  return (
    <Dialog title={t("report")} onClose={onClose}>
      {send.isSuccess ? (
        <div className="grid gap-4">
          <p role="status">{t("thanks")}</p>
          <Button onClick={onClose}>{t("close")}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <Select label={t("reportWhy")} name="reason">
            {reasons.map((r) => (
              <option key={r} value={r}>
                {t(`r_${r}`)}
              </option>
            ))}
          </Select>
          <TextArea label={t("reportNote")} name="note" maxLength={500} />
          <FormError error={send.error} />
          <div className="grid grid-cols-2 gap-2">
            <Button kind="quiet" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" busy={send.isPending}>
              {t("send")}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
