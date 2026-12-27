"use client";
// The first page. Visitors can fill in one real bubble before they register.
import Link from "next/link";
import { useState } from "react";
import { PublicHeader } from "@/components/shell";
import { Bubble, cx, LinkButton, useLetter } from "@/components/ui";
import { useText } from "@/lib/i18n";
import { LETTERS, type Letter } from "@/lib/types";

const demoOptions = { A: "demoA", B: "demoB", C: "demoC", D: "demoD" } as const;
const features = [["f1", "f1t"], ["f2", "f2t"], ["f3", "f3t"], ["f4", "f4t"], ["f5", "f5t"]] as const;

export default function LandingPage() {
  const { t } = useText();
  return (
    <>
      <PublicHeader />
      <main>
        <section className="mx-auto grid max-w-5xl items-center gap-8 px-4 pt-6 pb-14 md:grid-cols-2 md:gap-14 md:pt-14">
          <div>
            <h1 className="text-4xl sm:text-5xl">{t("heroTitle")}</h1>
            <p className="mt-4 max-w-md text-lg text-soft">{t("heroText")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/register">{t("startFree")}</LinkButton>
              <LinkButton href="/pricing" kind="quiet">
                {t("pricing")}
              </LinkButton>
            </div>
          </div>
          <DemoQuestion />
        </section>
        <section className="border-y border-line bg-sheet">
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
      <footer className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-soft">
        <Link href="/pricing" className="font-medium text-print underline underline-offset-4">
          {t("pricing")}
        </Link>
        <p>{t("footer")}</p>
      </footer>
    </>
  );
}

/** A piece of a real answer sheet. The right answer is C. */
function DemoQuestion() {
  const { t } = useText();
  const letter = useLetter();
  const [chosen, setChosen] = useState<Letter | null>(null);
  return (
    <div className="rounded-xl border-2 border-line bg-sheet p-5">
      <h2 className="mb-4">{t("demoQ")}</h2>
      <div className="grid gap-2">
        {LETTERS.map((l) => {
          const tone = chosen === null ? "empty" : l === "C" ? "good" : l === chosen ? "bad" : "empty";
          return (
            <button key={l} type="button" disabled={chosen !== null} onClick={() => setChosen(l)} className={cx("flex min-h-13 items-center gap-3 rounded-full border bg-white py-1.5 pr-4 pl-2 text-left text-lg", tone === "good" ? "border-good" : tone === "bad" ? "border-bad" : "border-line")}>
              <Bubble tone={tone}>{letter(l)}</Bubble>
              {t(demoOptions[l])}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={cx("mt-4 min-h-24", chosen === null && "text-print")}>
        {t(chosen === null ? "tryOne" : chosen === "C" ? "demoRight" : "demoWrong")}
      </p>
    </div>
  );
}
