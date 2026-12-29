"use client";
// The answer sheet of the exam hall: one line of bubbles for each question. It shows and changes the
// same answers as the question on the screen, so a learner can work on either of them.
import { Flag } from "lucide-react";
import type { Answer } from "@/lib/exam";
import { useText } from "@/lib/i18n";
import { LETTERS, type ExamQuestion } from "@/lib/types";
import { Bubble, cx, useLetter } from "./ui";

export function AnswerSheet({ questions, answers, index, onGo, onChange }: { questions: ExamQuestion[]; answers: Record<number, Answer>; index: number; onGo: (i: number) => void; onChange: (position: number, change: Partial<Answer>) => void }) {
  const { t, n } = useText();
  const letter = useLetter();
  return (
    <>
      <p className="mb-3 text-sm text-soft">{t("sheetHint")}</p>
      {/* two columns on a phone, one beside the question on a computer */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(10.25rem,1fr))] gap-x-2">
        {questions.map((q, i) => {
          const a = answers[q.position];
          return (
            <div key={q.position} role="radiogroup" aria-label={t("sheetRow", { n: q.position })} className="flex items-center gap-1 border-b-2 border-line py-1">
              <button type="button" aria-label={t("sheetRow", { n: q.position })} onClick={() => onGo(i)} className={cx("relative flex h-8 w-9 shrink-0 items-center justify-center rounded text-sm font-semibold tabular-nums hover:bg-sheet", i === index && "bg-marker text-black")}>
                {n(q.position)}
                {a.marked && <Flag className="absolute -top-1 -right-0.5 size-3.5 fill-marker text-ink" aria-hidden />}
              </button>
              {LETTERS.map((l) => (
                <label key={l} className="cursor-pointer rounded-full has-focus-visible:outline-4 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring">
                  <input type="radio" name={`sheet${q.position}`} className="sr-only" aria-label={l} checked={a.selected === l} onChange={() => onChange(q.position, { selected: l })} />
                  <Bubble tone={a.selected === l ? "ink" : "empty"} size="size-7.5" className="text-sm">
                    {letter(l)}
                  </Bubble>
                </label>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
