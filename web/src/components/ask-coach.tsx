"use client";
// Ask the coach: a typed question or one tap. The answer uses the learner's own numbers.
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import type { AiAnswer, CoachReply } from "@/lib/types";
import { StartButton } from "./start";
import { Button, FormError, inputClass, LinkButton } from "./ui";

const chips = ["ask1", "ask2", "ask3", "ask4", "ask5"] as const;

export function AskCoach() {
  const { t, lang, mode } = useText();
  const [text, setText] = useState("");
  const [talk, setTalk] = useState<{ question: string; answer: AiAnswer<CoachReply> }[]>([]); // newest first
  const ask = useMutation({
    mutationFn: (question: string) => api<AiAnswer<CoachReply>>("/ai/ask", "POST", { question, language: lang }),
    onSuccess: (answer, question) => {
      setTalk((old) => [{ question, answer }, ...old]);
      setText("");
    },
  });
  const noData = ask.error instanceof ApiError && ask.error.code === "NOT_ENOUGH_DATA";
  return (
    <section>
      <h2 className="text-3xl">{t("askTitle")}</h2>
      <p className="mt-1 mb-4 max-w-prose text-soft">{t("askText")}</p>
      <div className="mb-4 flex flex-wrap gap-2.5">
        {chips.map((key) => (
          <button key={key} type="button" disabled={ask.isPending} onClick={() => ask.mutate(t(key))} className="press min-h-11 rounded-lg border-3 border-edge bg-card px-3.5 text-left font-medium disabled:opacity-50">
            {t(key)}
          </button>
        ))}
      </div>
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim().length > 2) ask.mutate(text.trim());
        }}
      >
        <input aria-label={t("askLabel")} placeholder={t("askLabel")} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} className={`${inputClass} min-w-0 flex-1 basis-60`} />
        <Button type="submit" busy={ask.isPending} disabled={text.trim().length < 3}>
          {t(ask.isPending ? "explaining" : "askSend")}
        </Button>
      </form>
      <div className="mt-3 empty:hidden">
        {noData ? (
          <div className="grid justify-items-start gap-3">
            <p>{t("needData")}</p>
            <LinkButton href="/home">{t("takeExam")}</LinkButton>
          </div>
        ) : (
          <FormError error={ask.error} />
        )}
      </div>
      <ul aria-live="polite" className="mt-5 grid gap-5 empty:hidden">
        {talk.map(({ question, answer: { content: c, origin } }, i) => (
          <li key={talk.length - i} className="box overflow-hidden">
            <p className="border-b-3 border-edge bg-sheet px-4 py-2.5 font-semibold sm:px-5">{question}</p>
            <div className="grid justify-items-start gap-3 p-4 sm:p-5">
              <p className="max-w-prose whitespace-pre-line">{c.answer}</p>
              {/* the exercise that fits to the answer */}
              {c.mode === "cards" ? (
                <LinkButton href={`/play/cards${c.subject_id ? `?subject=${c.subject_id}` : ""}`}>{t("openCards")}</LinkButton>
              ) : (
                c.mode && (
                  <StartButton body={{ mode: c.mode, ...(c.subject_id && { subject_id: c.subject_id }) }}>
                    {t("start")}: {mode(c.mode)}
                  </StartButton>
                )
              )}
              <p className="text-sm text-soft">{t(origin === "gemini" ? "byGemini" : "byCoach")}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
