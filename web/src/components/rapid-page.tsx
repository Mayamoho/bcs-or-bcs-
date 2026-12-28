"use client";
// The 60-second round: is this the right answer or not?
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { bestOf, claimsOf, keepBest, pointsOf, type Claim } from "@/lib/quick";
import { useCards } from "@/lib/session";
import type { Deck } from "@/lib/types";
import { BackToPlay } from "./cards-page";
import { BcsTag, Button, cx, LimitError } from "./ui";

const SECONDS = 60;

export function RapidPage() {
  const { t } = useText();
  const cache = useQueryClient();
  const left = useCards().data?.rounds_left;
  const [game, setGame] = useState<{ no: number; claims: Claim[] } | null>(null);
  const start = useMutation({
    mutationFn: () => api<Deck>("/quick/rounds", "POST", {}),
    onSuccess: (deck) => {
      setGame({ no: (game?.no ?? 0) + 1, claims: claimsOf(deck.cards) });
      void cache.invalidateQueries({ queryKey: ["cards"] });
    },
  });
  const [best] = useState(() => bestOf("rapid"));
  return (
    <div className="mx-auto max-w-2xl">
      <BackToPlay />
      <h1 className="text-3xl sm:text-4xl">{t("rapidTitle")}</h1>
      {game ? (
        <Round key={game.no} claims={game.claims} onAgain={() => start.mutate()} busy={start.isPending} />
      ) : (
        <section className="box mt-4 grid justify-items-start gap-3 p-5 sm:p-6">
          <p className="text-lg">{t("rapidText")}</p>
          <p className="text-soft">{t("gameRule")}</p>
          {best !== null && <p className="font-semibold">{t("bestHere", { n: best })}</p>}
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

/** One round, from the first claim to the result. */
function Round({ claims, onAgain, busy }: { claims: Claim[]; onAgain: () => void; busy: boolean }) {
  const { t, n, subject } = useText();
  const [end] = useState(() => performance.now() + SECONDS * 1000);
  const [left, setLeft] = useState(SECONDS);
  const [calls, setCalls] = useState<boolean[]>([]); // right or wrong, one for each answered claim
  const over = left <= 0 || calls.length === claims.length;
  const right = calls.filter(Boolean).length;
  const points = pointsOf(right, calls.length - right);
  const streak = calls.length - 1 - calls.lastIndexOf(false); // right calls in a row up to now

  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setLeft(Math.max((end - performance.now()) / 1000, 0)), 200);
    return () => clearInterval(timer);
  }, [end, over]);

  const call = (yes: boolean) => {
    if (!over) setCalls([...calls, claims[calls.length].right === yes]);
  };
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "ArrowRight") call(true);
    if (e.key === "ArrowLeft") call(false);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (over) return <RapidResult claims={claims} calls={calls} points={points} right={right} onAgain={onAgain} busy={busy} />;
  const claim = claims[calls.length];
  const last = calls.length ? { ok: calls[calls.length - 1], claim: claims[calls.length - 1] } : null;
  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        <span className="bar block h-6 flex-1">
          <span className={cx("block h-full", left <= 10 ? "bg-sun" : "bg-desh")} style={{ width: `${(left / SECONDS) * 100}%` }} />
        </span>
        <p role="timer" aria-label={t("left")} className="w-10 text-right font-head text-2xl leading-none font-extrabold tabular-nums">
          {n(Math.ceil(left))}
        </p>
      </div>
      <p className="mt-2 flex justify-between gap-3 font-semibold tabular-nums">
        <span>{t("points", { n: points })}</span>
        {streak > 1 && <span className="text-good">{t("inARow", { n: streak })}</span>}
      </p>
      <article className="box mt-3 p-5 sm:p-6">
        <p className="flex flex-wrap items-center gap-2 text-sm text-soft">
          {subject(claim.card)} <BcsTag no={claim.card.bcs_no} />
        </p>
        <h2 className="mt-1 min-h-20 font-sans text-xl leading-normal font-semibold whitespace-pre-line">{claim.card.body}</h2>
        <p className="mt-4 text-sm text-soft">{t("isIt")}</p>
        <p className="mt-1 rounded border-3 border-edge bg-gold px-4 py-3 text-xl font-semibold break-words text-black">{claim.answer}</p>
      </article>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button kind="danger" className="min-h-16! text-2xl!" onClick={() => call(false)}>
          <X className="size-7 shrink-0" strokeWidth={3} aria-hidden /> {t("sayNo")}
        </Button>
        <Button className="min-h-16! text-2xl!" onClick={() => call(true)}>
          <Check className="size-7 shrink-0" strokeWidth={3} aria-hidden /> {t("sayYes")}
        </Button>
      </div>
      {/* what happened with the last one */}
      <p role="status" className={cx("mt-4 min-h-12 font-medium", last?.ok ? "text-good" : "text-bad")}>
        {last && (last.ok ? "+1" : `−${n(0.5)}. ${t("rightAnswer")}: ${last.claim.card.options[last.claim.card.correct_option]}`)}
      </p>
    </>
  );
}

/** Points, the record of this device, and the questions to look at once more. */
function RapidResult({ claims, calls, points, right, onAgain, busy }: { claims: Claim[]; calls: boolean[]; points: number; right: number; onAgain: () => void; busy: boolean }) {
  const { t } = useText();
  const [record] = useState(() => points > 0 && keepBest("rapid", points));
  const missed = claims.filter((_, i) => calls[i] === false);
  return (
    <div className="mt-4 grid gap-8">
      <section className="box overflow-hidden">
        <div className="on-bright grid justify-items-start gap-2 bg-desh p-6 text-black">
          <h2 className="text-5xl">{t("points", { n: points })}</h2>
          <p className="text-lg">{t("rapidSum", { a: right, b: calls.length - right })}</p>
          <p className="font-semibold">{record ? t("newBest") : t("bestHere", { n: bestOf("rapid") ?? 0 })}</p>
          <Button kind="danger" busy={busy} className="mt-2" onClick={onAgain}>
            {t("playAgain")}
          </Button>
        </div>
      </section>
      {missed.length > 0 && (
        <section>
          <h2 className="mb-3">{t("lookAgain")}</h2>
          <ul className="grid gap-3">
            {missed.map(({ card: c }) => (
              <li key={c.question_id} className="box p-4">
                <p className="font-medium whitespace-pre-line">{c.body}</p>
                <p className="mt-1 font-semibold text-good">{c.options[c.correct_option]}</p>
                {c.explanation && <p className="mt-1 text-soft">{c.explanation}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
