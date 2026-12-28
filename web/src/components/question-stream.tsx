"use client";
// The questions on the first page. A visitor can go on and on: every visit starts with
// another question of the supplied dataset, and the score counts like in the real exam.
import { TrainFront } from "lucide-react";
import { useState } from "react";
import { stations } from "@/lib/bangla";
import questions from "@/lib/demo-questions.json";
import { shuffled } from "@/lib/demo";
import { useText } from "@/lib/i18n";
import { LETTERS, type Letter } from "@/lib/types";
import { Bubble, Button, cx, LinkButton, useLetter } from "./ui";

export default function QuestionStream() {
  const { t, n, lang } = useText();
  const letter = useLetter();
  const [deck] = useState(() => shuffled(questions)); // a new order whenever the page opens
  const [at, setAt] = useState(0); // which question is on the screen
  const [chosen, setChosen] = useState<Letter | null>(null);
  const [marks, setMarks] = useState<boolean[]>([]); // right or wrong, one entry per answer
  const q = deck[at % deck.length]; // after the last question it starts again
  const right = marks.filter(Boolean).length;
  const score = right - (marks.length - right) / 2; // +1 and −0.5
  const ride = `${((right % stations.length) / (stations.length - 1)) * 100}%`; // after the last station it starts again

  const choose = (l: Letter) => {
    setChosen(l);
    setMarks([...marks, l === q.correct]);
  };
  const next = () => {
    setChosen(null);
    setAt(at + 1);
  };
  return (
    <div className="box p-5">
      {/* The ride of this visit: every right answer is one station on metro line 6. */}
      <div className="mb-4 min-h-14">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-link">{marks.length === 0 ? t("tryOne") : t("nextStop", { s: stations[(right + 1) % stations.length][lang] })}</span>
          <span role="status" className="shrink-0 font-head text-lg font-extrabold tabular-nums">
            {marks.length > 0 && t("yourScore", { n: signed(score, n) })}
          </span>
        </div>
        <div aria-hidden className="relative mx-4 mt-3">
          <span className="bar block h-4">
            <span className="block h-full bg-done transition-[width] duration-500" style={{ width: ride }} />
          </span>
          <span className="absolute top-1/2 flex size-8 -translate-1/2 items-center justify-center rounded-md border-2 border-edge bg-marker text-black transition-[left] duration-500" style={{ left: ride }}>
            <TrainFront className="size-4" />
          </span>
        </div>
      </div>
      <h2 className="mb-4 font-sans text-xl leading-normal font-semibold whitespace-pre-line">{q.body}</h2>
      <div key={at} className="grid gap-3">
        {LETTERS.map((l) => {
          // Before the answer all bubbles are empty. Then the right one is green, a wrong choice red.
          const tone = chosen === null ? "empty" : l === q.correct ? "good" : l === chosen ? "bad" : "empty";
          return (
            <button key={l} type="button" disabled={chosen !== null} onClick={() => choose(l)} className={cx("flex min-h-13 items-center gap-3 rounded-lg border-3 border-edge py-1.5 pr-4 pl-2 text-left text-lg leading-snug", tone === "good" ? "bg-good-tint" : tone === "bad" ? "bg-bad-tint" : "bg-card", chosen === null && "press")}>
              <Bubble tone={tone}>{letter(l)}</Bubble>
              <span className="min-w-0 break-words">{q.options[l]}</span>
            </button>
          );
        })}
      </div>
      {/* aria-live: screen readers read the explanation aloud as soon as it appears */}
      <div aria-live="polite">
        {chosen !== null && (
          <div className="mt-4 grid gap-3">
            <p className={cx("font-head text-xl font-extrabold", chosen === q.correct ? "text-good" : "text-bad")}>{t(chosen === q.correct ? "plusOne" : "minusHalf")}</p>
            <p>{q.explanation}</p>
            <p className="rounded-lg border-2 border-edge bg-marker-tint px-3 py-2">
              <b className="text-link">{t("simply")}: </b>
              {q.example}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={next}>{t("nextQ")}</Button>
              {marks.length >= 3 && (
                <LinkButton href="/register" kind="quiet">
                  {t("keepScore")}
                </LinkButton>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** "+2.5", "−0.5" or "0", with a real minus sign. */
const signed = (value: number, n: (v: number) => string) => (value > 0 ? "+" : value < 0 ? "−" : "") + n(Math.abs(value));
