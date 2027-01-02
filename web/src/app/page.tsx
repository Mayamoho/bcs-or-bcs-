"use client";
// The first page. Visitors can try the app before they register: questions, a mini exam and the
// guess trainer. The features and the walkthrough film have pages of their own.
import { BookOpenText, CirclePlay, LibraryBig, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Shape, Tile, toneAt, toneClass } from "@/components/blocks";
import { Answers } from "@/components/faq-page";
import { GuessTrainer } from "@/components/guess-trainer";
import { PublicHeader } from "@/components/shell";
import { cx, LinkButton } from "@/components/ui";
import { faq } from "@/lib/faq";
import { useText } from "@/lib/i18n";
import { useExamRules } from "@/lib/session";

// The order of the questions is random, so the server must not draw them: its question
// would differ from the one in the browser. An empty sheet holds the place meanwhile.
const QuestionStream = dynamic(() => import("@/components/question-stream"), { ssr: false, loading: () => <div className="box min-h-120" /> });

/** The page that visitors see first. */
export default function LandingPage() {
  const { t, lang } = useText();
  return (
    <>
      <PublicHeader />
      <main className="overflow-x-clip">
        {/* A violet field with shapes. The yellow button and the sun behind the question lead the eye. */}
        <section className="relative overflow-hidden border-b-3 border-edge bg-deep">
          <Shape name="steps" className="absolute -bottom-6 -left-8 hidden size-48 -scale-x-100 md:block" fill="#93f2d5" />
          <div className="relative mx-auto grid max-w-6xl gap-6 px-4 pt-6 pb-10 md:grid-cols-2 md:gap-14 md:pt-16 md:pb-24">
            <div className="on-deep relative text-ink">
              <h1 className="text-4xl leading-snug sm:text-5xl">{t("heroTitle")}</h1>
              <p className="mt-5 max-w-md text-lg">{t("heroText")}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton href="/register" kind="main">
                  {t("startFree")}
                </LinkButton>
                <LinkButton href="/try" kind="quiet">
                  {t("miniStart")}
                </LinkButton>
              </div>
              <p className="mt-5 flex flex-wrap gap-x-5">
                <Link href="/study" className="inline-flex min-h-11 items-center gap-2 font-medium underline underline-offset-4">
                  <BookOpenText className="size-5" aria-hidden /> {lang === "bn" ? "বাংলা নোট ও পিডিএফ" : "Bangla study notes and PDFs"}
                </Link>
                <Link href="/walkthrough" className="inline-flex min-h-11 items-center gap-2 font-medium underline decoration-2 underline-offset-4">
                  <CirclePlay className="size-5" aria-hidden /> {t("watch")}
                </Link>
              </p>
            </div>
            <div className="relative">
              <Shape name="sun" className="absolute -top-20 -right-24 size-88 md:-right-36 md:size-120" fill="#ffd91f" />
              <Shape name="flower" className="absolute -bottom-14 -left-10 size-36 md:-left-16 md:size-44" fill="#ff9dd8" />
              <div className="relative">
                <QuestionStream />
              </div>
            </div>
          </div>
        </section>

        <FreeToday />

        {/* two things to try without an account */}
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-3xl">{t("tryTitle")}</h2>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className={cx("box relative flex flex-col items-start overflow-hidden p-6", toneClass("mint"))}>
              <Shape name="flower" plain className="absolute -right-10 -bottom-12 size-56" />
              <h3 className="relative text-3xl">{t("miniTitle")}</h3>
              <p className="relative mt-1 mb-5 max-w-prose text-lg">{t("miniText")}</p>
              <LinkButton href="/try" className="relative mt-auto">
                {t("miniStart")}
              </LinkButton>
            </div>
            <div className="box p-6">
              <GuessTrainer />
            </div>
          </div>
        </section>

        {/* one question of each topic of the FAQ */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_1.6fr] lg:gap-12">
          <div>
            <h2 className="text-3xl">{t("faqShort")}</h2>
            <p className="mt-1 text-lg text-soft">{t("faqIntro")}</p>
            <LinkButton href="/faq" kind="quiet" className="mt-5">
              {t("faqMore")}
            </LinkButton>
          </div>
          <Answers items={faq.map((g) => g.items[0])} />
        </section>

        {/* where to go next */}
        <section className="mx-auto max-w-6xl px-4 pt-8 pb-16">
          <h2 className="mb-5 text-3xl">{t("lookAround")}</h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["/features", "sky", Sparkles, "flower", t("featuresTitle"), t("featuresShort")],
                ["/walkthrough", "pink", CirclePlay, "ring", t("walkTitle"), t("walkShort")],
                ["/past", "lilac", LibraryBig, "steps", t("pastTitle"), t("pastShort")],
                ["/pricing", "lime", BookOpenText, "sun", t("pricing"), t("pricingIntro")],
              ] as const
            ).map(([href, tone, icon, shape, title, text]) => (
              <li key={href}>
                <Tile href={href} tone={tone} icon={icon} shape={shape} title={title} className="h-full min-h-48">
                  {text}
                </Tile>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t-3 border-edge bg-card">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <nav aria-label={t("groupApp")} className="mb-2 flex flex-wrap gap-x-6">
            {([["/features", "features"], ["/faq", "faqNav"], ["/pricing", "pricing"], ["/walkthrough", "walkNav"]] as const).map(([href, key]) => (
              <Link key={href} href={href} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
                {t(key)}
              </Link>
            ))}
          </nav>
          <p className="text-soft">{t("footer")}</p>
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
    <section className="mx-auto max-w-6xl px-4 pt-12">
      <h2 className="text-3xl">{t("freeDaily")}</h2>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3">
        {free.map((c, i) => (
          <li key={c.mode} className={cx("box p-4 sm:p-5", toneClass(toneAt(i + 1)))}>
            <b className="figure font-head text-7xl leading-none font-extrabold tabular-nums">{c.free_daily_limit === null ? "∞" : n(c.free_daily_limit)}</b>
            <b className="mt-3 block font-head text-xl leading-tight">{mode(c.mode)}</b>
            <span className="mt-1 block text-sm leading-snug">
              {n(c.question_count)} {t("questions")}, {n(c.duration_seconds / 60)} {t("minutes")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
