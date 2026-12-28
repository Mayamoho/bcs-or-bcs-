"use client";
// Quick practice for two spare minutes: flashcards and two games.
import { Layers, Link2, Timer } from "lucide-react";
import { useText } from "@/lib/i18n";
import { useCards } from "@/lib/session";
import { LinkButton, Load } from "./ui";

/** Days until a card of each box comes back. The API uses the same steps. */
const DAYS = [1, 2, 4, 8, 16];

export function PlayPage() {
  const { t, n } = useText();
  const cards = useCards();
  return (
    <>
      <h1>{t("play")}</h1>
      <p className="mt-2 max-w-prose text-lg">{t("playIntro")}</p>
      <Load query={cards}>
        {(c) => (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="box overflow-hidden lg:col-span-2">
              <div className="on-bright grid gap-4 bg-desh p-5 text-black sm:p-6">
                <h2 className="flex items-center gap-3 text-3xl">
                  <Layers className="size-8 shrink-0" aria-hidden /> {t("cardsTitle")}
                </h2>
                <p className="max-w-prose">{t("cardsText")}</p>
                <p className="font-head text-xl font-bold">{c.due > 0 ? t("dueN", { n: c.due }) : t("dueNone")}</p>
                <div className="flex flex-wrap gap-3">
                  <LinkButton href="/play/cards" kind="danger">
                    {t("deckMix")}
                  </LinkButton>
                  <LinkButton href="/play/cards?from=mistakes" kind="quiet">
                    {t("deckMistakes")}
                  </LinkButton>
                  <LinkButton href="/play/cards?from=past" kind="quiet">
                    {t("deckPast")}
                  </LinkButton>
                </div>
                {c.cards_left !== null && <p className="text-sm">{t("leftToday", { n: c.cards_left })}</p>}
              </div>
              <div className="border-t-3 border-edge p-5 sm:p-6">
                <h3 className="text-xl">{t("boxesTitle")}</h3>
                <p className="mt-0.5 max-w-prose text-soft">{t("boxesText")}</p>
                <ol className="mt-4 grid grid-cols-5 gap-2 sm:gap-4">
                  {c.boxes.map((count, i) => (
                    <li key={i} className="grid justify-items-center gap-1 text-center">
                      <span className="flex h-16 w-full items-center justify-center rounded-lg border-3 border-edge bg-gold font-head text-3xl font-extrabold text-black tabular-nums sm:h-20 sm:text-4xl">{n(count)}</span>
                      <span className="text-xs leading-tight text-soft sm:text-sm">{i ? t("afterDays", { n: DAYS[i] }) : t("afterDay")}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
            {([["/play/rapid", Timer, "rapidTitle", "rapidText"], ["/play/match", Link2, "matchTitle", "matchText"]] as const).map(([href, Icon, title, text]) => (
              <section key={href} className="box flex flex-col items-start gap-3 p-5 sm:p-6">
                <h2 className="flex items-center gap-3 text-2xl">
                  <Icon className="size-7 shrink-0" aria-hidden /> {t(title)}
                </h2>
                <p>{t(text)}</p>
                {c.rounds_left !== null && <p className="text-sm text-soft">{t("leftToday", { n: c.rounds_left })}</p>}
                <LinkButton href={href} className="mt-auto">
                  {t("start")}
                </LinkButton>
              </section>
            ))}
          </div>
        )}
      </Load>
    </>
  );
}
