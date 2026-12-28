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

// The order of the questions is random, so the server must not draw them: its question
// would differ from the one in the browser. An empty sheet holds the place meanwhile.
const QuestionStream = dynamic(() => import("@/components/question-stream"), { ssr: false, loading: () => <div className="min-h-110 rounded-xl border-2 border-line bg-sheet" /> });

/** The five features: name of the title, name of the text. */
const features = [["f1", "f1t"], ["f2", "f2t"], ["f3", "f3t"], ["f4", "f4t"], ["f5", "f5t"]] as const;

/** The page that visitors see first. */
export default function LandingPage() {
  const { t } = useText();
  return (
    <>
      <PublicHeader />
      <main>
        {/* headline, buttons and the endless questions */}
        <section className="mx-auto grid max-w-5xl gap-8 px-4 pt-6 pb-14 md:grid-cols-2 md:gap-14 md:pt-14">
          <div>
            <h1 className="font-sign text-5xl leading-tight font-normal text-deep sm:text-6xl sm:leading-tight">{t("heroTitle")}</h1>
            <p className="mt-4 max-w-md text-lg text-soft">{t("heroText")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/register">{t("startFree")}</LinkButton>
              <LinkButton href="/try" kind="quiet">
                {t("miniStart")}
              </LinkButton>
            </div>
            <p className="mt-4">
              <a href="#walkthrough" className="inline-flex min-h-11 items-center font-medium text-print underline underline-offset-4">
                {t("watch")}
              </a>
            </p>
          </div>
          <QuestionStream />
        </section>

        {/* two more things to try, both without an account */}
        <section className="bg-sheet">
          <div aria-hidden className="jamdani pt-1" />
          <div className="mx-auto max-w-5xl px-4 py-12">
            <h2 className="text-2xl">{t("tryTitle")}</h2>
            <div className="mt-6 grid gap-10 md:grid-cols-2 md:gap-14">
              <div>
                <h3 className="text-xl">{t("miniTitle")}</h3>
                <p className="mt-1 mb-4 max-w-prose text-soft">{t("miniText")}</p>
                <LinkButton href="/try">{t("miniStart")}</LinkButton>
              </div>
              <GuessTrainer />
            </div>
          </div>
        </section>

        {/* the ride to the goal: what the scores mean */}
        <section className="bg-deep text-white">
          <div className="mx-auto max-w-5xl px-4 py-12">
            <h2 className="text-2xl">{t("onRoute")}</h2>
            <p className="mt-1 max-w-prose text-white/90">{t("lineNote")}</p>
            <div className="mt-6">
              <RideDemo />
            </div>
          </div>
        </section>

        {/* the film */}
        <section id="walkthrough" className="mx-auto max-w-5xl scroll-mt-4 px-4 py-12">
          <h2 className="text-2xl">{t("walkTitle")}</h2>
          <p className="mt-1 mb-6 max-w-prose text-soft">{t("walkText")}</p>
          <Walkthrough />
        </section>

        {/* what the app can do */}
        <section className="border-t border-line">
          <dl className="mx-auto grid max-w-5xl gap-x-14 gap-y-8 px-4 py-12 md:grid-cols-2">
            {features.map(([title, text]) => (
              <div key={title}>
                <dt className="text-xl font-bold font-stretch-[85%]">{t(title)}</dt>
                <dd className="mt-1 max-w-prose text-soft">{t(text)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="mx-auto flex max-w-5xl flex-col gap-3 border-t border-line px-4 py-8 text-sm text-soft">
        <Link href="/pricing" className="font-medium text-print underline underline-offset-4">
          {t("pricing")}
        </Link>
        <p>{t("footer")}</p>
      </footer>
    </>
  );
}
