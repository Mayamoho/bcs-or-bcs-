"use client";
// Questions and answers. The browser opens and closes the answers itself.
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { faq, findAnswers, type Answer } from "@/lib/faq";
import { useText } from "@/lib/i18n";
import { toneAt, toneClass } from "./blocks";
import { PublicHeader } from "./shell";
import { cx, inputClass, LinkButton } from "./ui";

export function FaqPage() {
  const { t, lang } = useText();
  const [search, setSearch] = useState("");
  const found = findAnswers(search, lang);
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 pt-5 pb-16">
        <h1>{t("faqTitle")}</h1>
        <p className="mt-2 text-lg">{t("faqIntro")}</p>
        <input type="search" aria-label={t("faqFind")} placeholder={t("faqFind")} value={search} onChange={(e) => setSearch(e.target.value)} className={cx(inputClass, "mt-5")} />
        <div aria-live="polite">
          {found.length === 0 && <p className="mt-8 text-lg">{t("faqNone")}</p>}
          {found.map((g) => (
            <section key={g.title.en} className="mt-9">
              <h2 className="mb-4 flex items-center gap-3">
                <span aria-hidden className={cx("size-6 rounded-full border-3 border-[#0c0912]", toneClass(toneAt(faq.findIndex((x) => x.title.en === g.title.en))))} />
                {g.title[lang]}
              </h2>
              <Answers items={g.items} />
            </section>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap gap-4">
          <LinkButton href="/try">{t("miniStart")}</LinkButton>
          <LinkButton href="/pricing" kind="quiet">
            {t("pricing")}
          </LinkButton>
        </div>
      </main>
    </>
  );
}

/** A list of questions. A tap opens the answer below. */
export function Answers({ items }: { items: Answer[] }) {
  const { lang } = useText();
  return (
    <ul className="grid gap-3">
      {items.map((x) => (
        <li key={x.q.en}>
          <details className="group rounded-xl border-3 border-edge bg-card">
            <summary className="flex min-h-14 list-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 font-semibold hover:bg-sheet [&::-webkit-details-marker]:hidden">
              {x.q[lang]}
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" strokeWidth={3} aria-hidden />
            </summary>
            <p className="px-4 pt-1 pb-4">{x.a[lang]}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
