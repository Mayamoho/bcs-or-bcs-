"use client";
// Flashcards: read, think, turn the card, and say honestly whether you knew it.
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, RotateCw, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { LETTERS, type Card, type Deck } from "@/lib/types";
import { Sources } from "./sources";
import { BcsTag, Bubble, Button, cx, isLimit, LimitError, LinkButton, Load, useLetter } from "./ui";

/** Reads /play/cards?from=past&bcs=46, ?subject=3 or ?topic=12 and writes the filter for the API. */
const filterOf = (q: { get: (name: string) => string | null }) =>
  new URLSearchParams([["from", q.get("from")], ["bcs_no", q.get("bcs")], ["subject_id", q.get("subject")], ["topic_id", q.get("topic")]].filter((x): x is [string, string] => !!x[1])).toString();

export function CardsPage() {
  const { t, ordinal } = useText();
  const q = useSearchParams();
  const filter = filterOf(q);
  const [round, setRound] = useState(0); // every sitting loads a new deck
  // A deck must not change while somebody learns with it, so it is never refreshed on its own.
  const deck = useQuery({ queryKey: ["deck", filter, round], queryFn: () => api<Deck>(`/cards?${filter}`), staleTime: Infinity, gcTime: 0, retry: false });
  const from = q.get("from");
  const bcs = Number(q.get("bcs"));
  const name = from === "mistakes" ? t("deckMistakes") : from === "past" ? (bcs ? t("bcsTag", { n: ordinal(bcs) }) : t("deckPast")) : t("deckMix");
  return (
    <div className="mx-auto max-w-2xl">
      <BackToPlay />
      <h1 className="text-3xl sm:text-4xl">
        {t("cardsTitle")} <span className="text-xl font-bold text-soft">{name}</span>
      </h1>
      {isLimit(deck.error) ? (
        <div className="mt-6">
          <LimitError error={deck.error} />
        </div>
      ) : (
      <Load query={deck}>
        {(d) =>
          d.cards.length ? (
            <Sitting key={round} cards={d.cards} onMore={() => setRound(round + 1)} />
          ) : (
            <div className="mt-6 grid justify-items-start gap-4">
              <p>{t("deckEmpty")}</p>
              <LinkButton href="/play">{t("allPlay")}</LinkButton>
            </div>
          )
        }
      </Load>
      )}
    </div>
  );
}

/** The way back to all quick exercises. */
export function BackToPlay() {
  const { t } = useText();
  return (
    <Link href="/play" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-leaf underline decoration-2 underline-offset-4">
      <ArrowLeft className="size-4" aria-hidden /> {t("allPlay")}
    </Link>
  );
}

/** One deck from the first card to the last. */
function Sitting({ cards, onMore }: { cards: Card[]; onMore: () => void }) {
  const { t, n } = useText();
  const cache = useQueryClient();
  const [index, setIndex] = useState(0);
  const [turned, setTurned] = useState(false);
  const [known, setKnown] = useState<boolean[]>([]); // one entry for each finished card
  const card = cards[index] as Card | undefined;

  // The next card appears at once. If the server cannot save the answer, the card comes back.
  const save = useMutation({
    mutationKey: ["review"],
    mutationFn: (x: { id: number; at: number; known: boolean }) => api<{ days: number }>(`/cards/${x.id}`, "POST", { known: x.known }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["cards"] }),
    onError: (_, x) => {
      setIndex(x.at);
      setKnown((list) => list.slice(0, x.at));
      setTurned(true);
    },
  });
  const saving = useIsMutating({ mutationKey: ["review"] }) > 0; // the next deck depends on the last answers
  const rate = (yes: boolean) => {
    if (!card || !turned) return;
    save.mutate({ id: card.question_id, at: index, known: yes });
    setKnown([...known, yes]);
    setIndex(index + 1);
    setTurned(false);
    window.scrollTo(0, 0);
  };

  // Space turns the card, the arrows answer.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
    if (e.key === " " && !turned && !(e.target as HTMLElement).closest("button, a")) {
      e.preventDefault(); // no scrolling
      setTurned(true);
    }
    if (e.key === "ArrowRight") rate(true);
    if (e.key === "ArrowLeft") rate(false);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const right = known.filter(Boolean).length;
  return (
    <>
      {/* one small field for each card */}
      <div className="mt-4 flex items-center gap-3">
        <div aria-hidden className="flex h-4 flex-1 gap-0.5">
          {cards.map((c, i) => (
            <span key={c.question_id} className={cx("flex-1 rounded-[2px] border border-edge", i < known.length ? (known[i] ? "bg-desh" : "bg-sun") : i === index ? "bg-gold" : "bg-card")} />
          ))}
        </div>
        <p className="font-head font-bold tabular-nums">
          {n(Math.min(index + 1, cards.length))} / {n(cards.length)}
        </p>
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm text-soft">
        {save.data && (save.data.days === 1 ? t("backTomorrow") : t("backIn", { n: save.data.days }))}
      </p>
      <div className="my-2 empty:hidden">
        <LimitError error={save.error} />
      </div>
      {card ? (
        <Flashcard key={card.question_id} card={card} turned={turned} onTurn={() => setTurned(true)} onRate={rate} />
      ) : (
        <section className="box mt-2 grid justify-items-start gap-4 p-6">
          <h2 className="text-3xl">{t("deckDone", { a: right, b: cards.length })}</h2>
          {right < cards.length && <p>{t("deckDoneText")}</p>}
          <div className="flex flex-wrap gap-3">
            <Button busy={saving} onClick={onMore}>
              {t("moreCards")}
            </Button>
            <LinkButton href="/play" kind="quiet">
              {t("allPlay")}
            </LinkButton>
          </div>
        </section>
      )}
    </>
  );
}

const FAR = 90; // pixels that count as a swipe

/** One card. The options stay in their place, so the eye finds the right one at once. */
function Flashcard({ card: c, turned, onTurn, onRate }: { card: Card; turned: boolean; onTurn: () => void; onRate: (known: boolean) => void }) {
  const { t, subject, topic } = useText();
  const letter = useLetter();
  const from = useRef<number | null>(null); // where the finger went down
  const [dx, setDx] = useState(0);
  const back = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (turned) back.current?.focus({ preventScroll: true }); // screen readers go on with the answer
  }, [turned]);

  // A finger may pull the turned card to the side. A mouse has the buttons and can select text.
  const move = (e: PointerEvent) => {
    if (from.current === null) return;
    const far = e.clientX - from.current;
    if (Math.abs(far) > 12) setDx(far);
  };
  const drop = (e: PointerEvent) => {
    if (from.current === null) return;
    const far = e.clientX - from.current;
    from.current = null;
    setDx(0);
    if (Math.abs(far) > FAR) onRate(far > 0);
  };
  return (
    <>
      <article
        onPointerDown={(e) => turned && e.pointerType !== "mouse" && (from.current = e.clientX)}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={() => {
          from.current = null;
          setDx(0);
        }}
        className={cx("box touch-pan-y p-5 sm:p-6", dx > FAR ? "bg-good-tint!" : dx < -FAR ? "bg-bad-tint!" : "")}
        style={dx ? { transform: `translateX(${dx}px) rotate(${dx / 40}deg)` } : undefined}
      >
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-soft">
          <span>
            {subject(c)}, {topic(c)}
          </span>
          <BcsTag no={c.bcs_no} />
        </p>
        <h2 className="mt-2 font-sans text-xl leading-normal font-semibold whitespace-pre-line sm:text-2xl sm:leading-normal">{c.body}</h2>
        <div ref={back} tabIndex={-1} key={String(turned)} className={cx("mt-4 outline-none", turned && "turn")}>
          <ul className="grid gap-1.5">
            {LETTERS.map((l) => {
              const right = turned && l === c.correct_option;
              return (
                <li key={l} className={cx("flex items-center gap-3 rounded border-2 py-1 pr-3 pl-1", right ? "border-edge bg-good-tint font-semibold" : "border-transparent", turned && !right && "text-soft")}>
                  <Bubble tone={right ? "good" : "empty"} size="size-8" className="text-sm">
                    {right ? "✓" : letter(l)}
                  </Bubble>
                  <span className="min-w-0 break-words">
                    {c.options[l]}
                    {right && <span className="sr-only"> ({t("rightAnswer")})</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {turned && (
            <div className="mt-4 grid gap-3 border-t-3 border-edge pt-4">
              {c.explanation && <p>{c.explanation}</p>}
              {c.simple_example && (
                <p className="rounded border-2 border-edge bg-sheet p-3">
                  <b className="font-semibold text-leaf">{t("example")}:</b> {c.simple_example}
                </p>
              )}
              <Sources items={c.sources ?? []} search={c.body} />
            </div>
          )}
        </div>
      </article>
      {/* A bar of its own, near the thumb and right above the tabs of a phone. It hides the text below it. */}
      <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-5 -mx-4 mt-5 border-t-3 border-edge bg-paper px-4 pt-3 pb-5 md:bottom-0 md:mx-0 md:border-0 md:px-0 md:pb-4">
        {turned ? (
          <div className="grid grid-cols-2 gap-3">
            <Button kind="danger" className="min-h-14! text-xl!" onClick={() => onRate(false)}>
              <X className="size-6 shrink-0" strokeWidth={3} aria-hidden /> {t("forgot")}
            </Button>
            <Button className="min-h-14! text-xl!" onClick={() => onRate(true)}>
              <Check className="size-6 shrink-0" strokeWidth={3} aria-hidden /> {t("knew")}
            </Button>
          </div>
        ) : (
          <Button className="min-h-14! w-full text-xl!" onClick={onTurn}>
            <RotateCw className="size-5 shrink-0" strokeWidth={3} aria-hidden /> {t("showAnswer")}
          </Button>
        )}
      </div>
      <p className="mt-5 hidden text-center text-sm text-soft md:block">{t("cardKeys")}</p>
      {turned && <p className="mt-5 text-center text-sm text-soft md:hidden">{t("cardSwipe")}</p>}
    </>
  );
}
