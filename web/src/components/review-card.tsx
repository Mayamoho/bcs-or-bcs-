"use client";
// One answered question after the exam, with the AI explanation and the report form.
import { useMutation } from "@tanstack/react-query";
import { Flag, Lock, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { LETTERS, type AiAnswer, type Explanation, type ReviewItem } from "@/lib/types";
import { lessonFor } from "@/lib/lessons";
import { Sources } from "./sources";
import { BcsTag, Bubble, Button, cx, Dialog, FormError, LinkButton, Select, TextArea, useLetter } from "./ui";

/** One question: the options, the explanation, the AI button and the report link. */
export function ReviewCard({ item: r, attemptId, isPro, forAdmin }: { item: ReviewItem; attemptId: string; isPro: boolean; forAdmin?: boolean }) {
  const { t, n, lang, subject, topic } = useText();
  const letter = useLetter();
  // is the report window open?
  const [reporting, setReporting] = useState(false);
  // wrong or skipped
  const missed = r.selected_option !== r.correct_option;
  // asks the AI Coach, but only when the button is pressed
  const explain = useMutation({ mutationFn: () => api<AiAnswer<Explanation>>("/ai/explain", "POST", { attempt_id: attemptId, position: r.position, language: lang }) });
  return (
    <article className="box p-4 sm:p-5">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
        {r.is_marked && <Flag className="size-4 fill-marker text-ink" aria-label={t("marked")} />}
        {n(r.position)}. {[subject(r), topic(r)].filter(Boolean).join(", ")} <BcsTag no={r.bcs_no} />
      </p>
      <h3 className="mt-1 mb-3 font-sans leading-normal font-semibold whitespace-pre-line">{r.body}</h3>
      {/* The four options. Green is the right answer, red is a wrong choice. */}
      <ul className="grid gap-1.5">
        {LETTERS.map((l) => {
          const right = l === r.correct_option;
          const mine = l === r.selected_option;
          return (
            <li key={l} className={cx("flex items-center gap-3 rounded border-2 py-1 pr-3 pl-1", right ? "border-edge bg-good-tint" : mine ? "border-edge bg-bad-tint" : "border-transparent")}>
              <Bubble tone={right ? "good" : mine ? "bad" : "empty"} size="size-8" className="text-sm">
                {right ? "✓" : mine ? "✕" : letter(l)}
              </Bubble>
              <span className="min-w-0 flex-1 break-words">{r.options[l]}</span>
              {(right || mine) && <span className={cx("shrink-0 text-sm font-semibold", right ? "text-good" : "text-bad")}>{t(mine ? "yourAnswer" : "rightAnswer")}</span>}
            </li>
          );
        })}
      </ul>
      {/* nothing was chosen */}
      {r.selected_option === null && <p className="mt-2 text-sm text-soft">{t("noAnswer")}</p>}
      {r.explanation && <p className="mt-3 max-w-prose whitespace-pre-line">{r.explanation}</p>}

      {!forAdmin && (!!r.sources?.length || !!explain.data?.sources?.length || lessonFor(r.subject, r.topic)) && (
        <details className="mt-2">
          <summary className="cursor-pointer py-2 text-link">{lang === "bn" ? "তথ্যসূত্র ও আরও পড়ার উপকরণ" : "References and further reading"}</summary>
          <Sources items={explain.data?.sources ?? r.sources} subject={r.subject} topic={r.topic} />
        </details>
      )}

      {/* Learners can ask the AI and report a problem. Admins only look. */}
      {!forAdmin && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {/* Only missed questions have the AI button. On the Free plan it shows a lock and leads to the plans. */}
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
      {/* a problem with the AI request; without one this box is hidden */}
      <div className="mt-3 empty:hidden">
        <FormError error={explain.error} />
      </div>
      {explain.data && <ExplanationBox answer={explain.data} />}
      {reporting && <ReportDialog questionId={r.question_id} onClose={() => setReporting(false)} />}
    </article>
  );
}

/** The answer of the AI Coach, part by part, and who wrote it. */
function ExplanationBox({ answer }: { answer: AiAnswer<Explanation> }) {
  const { t } = useText();
  const e = answer.content;
  // title in the dictionary, then the text
  const parts = [["whyCorrect", e.why_correct], ["whyWrong", e.why_wrong], ["example", e.example], ["tip", e.memory_tip]] as const;
  return (
    <section aria-live="polite" className="mt-2 rounded border-3 border-edge bg-sheet p-4">
      <p className="font-head text-xl leading-snug font-bold">{e.summary}</p>
      <dl className="mt-2 grid gap-2.5">
        {parts
          // leave out empty parts
          .filter(([, text]) => text)
          .map(([title, text]) => (
            <div key={title}>
              <dt className="font-semibold text-link">{t(title)}</dt>
              <dd className="max-w-prose whitespace-pre-line">{text}</dd>
            </div>
          ))}
      </dl>
      <hr className="my-4 border-t-3 border-edge" />

      <p className="mt-3 text-sm text-soft">{t(answer.origin === "gemini" ? "byGemini" : "byCoach")}</p>
    </section>
  );
}

/** What can be wrong with a question. The database uses the same names. */
const reasons = ["wrong_answer", "typo", "outdated", "unclear"] as const;

/** Lets a learner report a problem and says thank you afterwards. */
function ReportDialog({ questionId, onClose }: { questionId: number; onClose: () => void }) {
  const { t } = useText();
  const send = useMutation({ mutationFn: (body: Record<string, FormDataEntryValue>) => api(`/questions/${questionId}/report`, "POST", body) });
  // reads the form and sends it without loading a new page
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
