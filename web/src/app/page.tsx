"use client";
// The first page. Visitors can try the app before they register: questions, a mini exam,
// the guess trainer and the walkthrough film.
import dynamic from "next/dynamic";
import Link from "next/link";
import { RideDemo } from "@/components/deshi";
import { GuessTrainer } from "@/components/guess-trainer";
import { PublicHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui";
import { Walkthrough } from "@/components/walkthrough";
import { useText } from "@/lib/i18n";
import { useExamRules } from "@/lib/session";

// The order of the questions is random, so the server must not draw them: its question
// would differ from the one in the browser. An empty sheet holds the place meanwhile.
const QuestionStream = dynamic(() => import("@/components/question-stream"), { ssr: false, loading: () => <div className="box min-h-120" /> });

/** The six features: name of the title, name of the text. */
const features = [["f1", "f1t"], ["f2", "f2t"], ["f3", "f3t"], ["f4", "f4t"], ["f5", "f5t"], ["f6", "f6t"]] as const;

/** The page that visitors see first. */
export default function LandingPage() {
  const { t } = useText();
  return (
    <>
      <PublicHeader />
      <main>
        {/* A blue field. The two yellow things lead the eye: the button, and the sun behind the question. */}
        <section className="overflow-hidden border-b-3 border-edge bg-deep">
          <div className="mx-auto grid max-w-5xl gap-10 px-4 pt-10 pb-16 md:grid-cols-2 md:gap-14 md:pt-16 md:pb-20">
            <div className="on-deep text-ink">
              <h1 className="text-5xl leading-[1.12] sm:text-6xl sm:leading-[1.12]">{t("heroTitle")}</h1>
              <p className="mt-5 max-w-md text-lg">{t("heroText")}</p>
              <div className="mt-7 flex flex-wrap gap-4">
                <LinkButton href="/register" kind="main">
                  {t("startFree")}
                </LinkButton>
                <LinkButton href="/try" kind="quiet">
                  {t("miniStart")}
                </LinkButton>
              </div>
              <p className="mt-5">
                <a href="#walkthrough" className="inline-flex min-h-11 items-center font-medium underline decoration-2 underline-offset-4">
                  {t("watch")}
                </a>
              </p>
            </div>
            <div className="relative">
              <span aria-hidden className="absolute -top-12 -right-14 aspect-square w-88 rounded-full border-3 border-black bg-marker md:-right-28 md:w-120" />
              <div className="relative">
                <QuestionStream />
              </div>
            </div>
          </div>
        </section>

        <FreeToday />

        {/* two more things to try, both without an account */}
        <section className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-3xl">{t("tryTitle")}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="box flex flex-col items-start p-6">
              <h3 className="text-2xl">{t("miniTitle")}</h3>
              <p className="mt-1 mb-5 max-w-prose text-soft">{t("miniText")}</p>
              <LinkButton href="/try" className="mt-auto">
                {t("miniStart")}
              </LinkButton>
            </div>
            <div className="box p-6">
              <GuessTrainer />
            </div>
          </div>
        </section>

        {/* the ride to the goal: what the scores mean */}
        <section className="border-y-3 border-edge">
          <div className="on-deep bg-deep text-ink">
            <div className="mx-auto max-w-5xl px-4 py-14">
              <h2 className="text-3xl">{t("onRoute")}</h2>
              <p className="mt-1 max-w-prose text-soft">{t("lineNote")}</p>
              <div className="mt-6">
                <RideDemo />
              </div>
            </div>
          </div>
        </section>

        {/* the film */}
        <section id="walkthrough" className="mx-auto max-w-5xl scroll-mt-4 px-4 py-14">
          <h2 className="text-3xl">{t("walkTitle")}</h2>
          <p className="mt-1 mb-6 max-w-prose text-soft">{t("walkText")}</p>
          <Walkthrough />
        </section>

        {/* what the app can do */}
        <section className="border-t-3 border-edge bg-sheet">
          <dl className="mx-auto grid max-w-5xl gap-x-14 gap-y-8 px-4 py-14 md:grid-cols-2">
            {features.map(([title, text]) => (
              <div key={title}>
                <dt className="font-head text-2xl leading-tight font-extrabold">{t(title)}</dt>
                <dd className="mt-1 max-w-prose">{t(text)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="border-t-3 border-edge">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-soft">
          <Link href="/pricing" className="inline-flex min-h-11 items-center self-start font-medium text-link underline decoration-2 underline-offset-4">
            {t("pricing")}
          </Link>
          <p>{t("footer")}</p>
        </div>
      </footer>
    </>
  );
}

/** What a free account may do each day. The numbers are the limits of the API, so they are never out of date. */
function FreeToday() {
  const { t, n, mode } = useText();
  const { data } = useExamRules();
  const free = (data ?? []).filter((c) => c.free_daily_limit !== 0); // 0 = part of Pro
  if (!free.length) return null; // the server sleeps, and the page works without this part
  return (
    <section className="border-b-3 border-edge bg-card">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <h2>{t("freeDaily")}</h2>
        <ul className="mt-3 grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-6">
          {free.map((c) => (
            <li key={c.mode} className="flex items-center gap-4">
              <b className="font-head text-6xl leading-none font-extrabold tabular-nums">{c.free_daily_limit === null ? "∞" : n(c.free_daily_limit)}</b>
              <span className="leading-tight">
                <b className="block text-lg">{mode(c.mode)}</b>
                {n(c.question_count)} {t("questions")}, {n(c.duration_seconds / 60)} {t("minutes")}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
