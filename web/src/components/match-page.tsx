"use client";
// Match the pairs: five questions, five answers, three boards, one clock.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { answersOf, bestOf, boardsOf, keepBest } from "@/lib/quick";
import { useCards } from "@/lib/session";
import type { Card, Deck } from "@/lib/types";
import { BackToPlay } from "./cards-page";
import { Button, cx, LimitError } from "./ui";

export function MatchPage() {
  const { t } = useText();
  const cache = useQueryClient();
  const left = useCards().data?.rounds_left;
  const [game, setGame] = useState<{ no: number; boards: Card[][] } | null>(null);
  const start = useMutation({
    mutationFn: () => api<Deck>("/quick/rounds", "POST", {}),
    onSuccess: (deck) => {
      setGame({ no: (game?.no ?? 0) + 1, boards: boardsOf(deck.cards) });
      void cache.invalidateQueries({ queryKey: ["cards"] });
    },
  });
  const [best] = useState(() => bestOf("match"));
  return (
    <div className="mx-auto max-w-3xl">
      <BackToPlay />
      <h1 className="text-3xl sm:text-4xl">{t("matchTitle")}</h1>
      {game?.boards.length ? (
        <Game key={game.no} boards={game.boards} onAgain={() => start.mutate()} busy={start.isPending} />
      ) : (
        <section className="box mt-4 grid justify-items-start gap-3 p-5 sm:p-6">
          <p className="text-lg">{t("matchText")}</p>
          <p className="text-soft">{t("matchHow")}</p>
          {game && <p role="alert">{t("gameEmpty")}</p>}
          {best !== null && <p className="font-semibold">{t("bestTime", { n: best })}</p>}
          <Button busy={start.isPending} className="min-h-14! text-xl!" onClick={() => start.mutate()}>
            {t("startClock")}
          </Button>
          {left != null && <p className="text-sm text-soft">{t("leftToday", { n: left })}</p>}
        </section>
      )}
      <div className="mt-4 empty:hidden">
        <LimitError error={start.error} />
      </div>
    </div>
  );
}

/** All boards of one game, one after the other. */
function Game({ boards, onAgain, busy }: { boards: Card[][]; onAgain: () => void; busy: boolean }) {
  const { t, n } = useText();
  const [begin] = useState(() => performance.now());
  const [seconds, setSeconds] = useState(0);
  const [at, setAt] = useState(0); // the board on the screen
  const [wrong, setWrong] = useState(0);
  const [result, setResult] = useState<{ seconds: number; record: boolean } | null>(null);
  useEffect(() => {
    if (result) return;
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - begin) / 1000)), 250);
    return () => clearInterval(timer);
  }, [begin, result]);
  const done = () => {
    if (at + 1 < boards.length) return setAt(at + 1);
    const total = Math.max(Math.round((performance.now() - begin) / 1000), 1);
    // a shorter game is no record
    setResult({ seconds: total, record: boards.length === 3 && keepBest("match", total, true) });
  };
  if (result)
    return (
      <section className="box mt-4 overflow-hidden">
        <div className="on-bright grid justify-items-start gap-2 bg-desh p-6 text-black">
          <h2 className="text-4xl">{t("matchDone", { s: result.seconds })}</h2>
          <p className="text-lg">{t("wrongTries", { n: wrong })}</p>
          <p className="font-semibold">{result.record ? t("newBest") : bestOf("match") !== null && t("bestTime", { n: bestOf("match") ?? 0 })}</p>
          <Button kind="danger" busy={busy} className="mt-2" onClick={onAgain}>
            {t("playAgain")}
          </Button>
        </div>
      </section>
    );
  return (
    <>
      <div className="mt-3 mb-4 flex items-baseline justify-between gap-3">
        <p className="font-semibold">{t("board", { a: at + 1, b: boards.length })}</p>
        <p role="timer" className="rounded border-3 border-edge bg-card px-3 font-head text-xl font-extrabold tabular-nums">
          {n(seconds)}
        </p>
      </div>
      <Board key={at} cards={boards[at]} onWrong={() => setWrong(wrong + 1)} onDone={done} />
    </>
  );
}

/** Five questions on the left, their answers in another order on the right. */
function Board({ cards, onWrong, onDone }: { cards: Card[]; onWrong: () => void; onDone: () => void }) {
  const { t } = useText();
  const [answers] = useState(() => answersOf(cards));
  const [question, setQuestion] = useState<number | null>(null); // the chosen tiles
  const [answer, setAnswer] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);
  const [miss, setMiss] = useState<[number, number] | null>(null); // two tiles that do not fit

  // Either side may come first. The second tap decides.
  const pick = (q: number | null, a: number | null) => {
    setMiss(null);
    if (q === null || a === null) {
      setQuestion(q);
      setAnswer(a);
      return;
    }
    setQuestion(null);
    setAnswer(null);
    if (q !== a) {
      setMiss([q, a]);
      onWrong();
      return;
    }
    const next = [...found, q];
    setFound(next);
    if (next.length === cards.length) setTimeout(onDone, 450); // the last pair stays visible for a moment
  };
  const look = (id: number, chosen: boolean, wrong: boolean) =>
    cx("flex min-h-16 w-full items-center gap-2 rounded-lg border-3 border-edge p-2.5 text-left leading-snug break-words sm:min-h-18 sm:p-3", found.includes(id) ? "bg-good-tint text-soft" : wrong ? "shake bg-bad-tint" : chosen ? "bg-gold text-black" : "press bg-card");
  return (
    <>
      <div className="grid grid-cols-[3fr_2fr] gap-3 sm:gap-5">
        <ul className="grid gap-3">
          {cards.map(({ question_id: id, body }) => (
            <li key={id}>
              <button type="button" aria-pressed={question === id} disabled={found.includes(id)} onClick={() => pick(id, answer)} className={cx(look(id, question === id, miss?.[0] === id), "h-full text-sm sm:text-base")}>
                {found.includes(id) && <Check className="size-5 shrink-0 text-good" strokeWidth={3} aria-hidden />}
                <span className="min-w-0">{body}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="grid gap-3">
          {answers.map(({ id, text }) => (
            <li key={id}>
              <button type="button" aria-pressed={answer === id} disabled={found.includes(id)} onClick={() => pick(question, id)} className={cx(look(id, answer === id, miss?.[1] === id), "h-full font-semibold")}>
                <span className="min-w-0">{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p role="status" className="mt-4 text-soft">
        {miss ? t("sayNo") : t("matchHow")}
      </p>
    </>
  );
}
