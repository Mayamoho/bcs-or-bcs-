"use client";
import { ExternalLink } from "lucide-react";
import { useText } from "@/lib/i18n";
import type { Source } from "@/lib/types";

import { reading, resourceTitle, syllabus } from "@/lib/reading";

/** Keep answer evidence distinct from practice material for the wider subject. */
export function Sources({ items, search, subject }: { items?: Source[]; search: string; subject: string }) {
  const { t, lang } = useText();
  const pages = reading[subject]?.pages ?? [];
  const page = pages.find((p) => p.matches.test(search)) ?? pages[0];
  const extra = page ? { url: page.url, title: resourceTitle(page, lang) }
    : { url: syllabus, title: lang === "bn" ? "বিসিএস প্রিলিমিনারির সিলেবাস (PDF)" : "BCS preliminary syllabus (PDF)" };
  const links = items ?? [];
  return (
    <div>
      {links.length > 0 && <>
      <p className="font-semibold text-link">{t("sources")}</p>
      <ul className="mt-1 grid gap-1">
        {links.map((s) => (
          <li key={s.url}>
            {/* noreferrer: the other site does not learn where the visitor came from */}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-link">
              <ExternalLink className="size-4 shrink-0" aria-hidden />
              <span>
                <span className="font-medium underline underline-offset-4">{s.title}</span>
                <span className="text-soft">, {s.publisher}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-sm text-soft">{t("sourcesNote")}</p>
      </>}
      {!links.some((link) => link.url === extra.url) && (
        <div className="mt-2">
          <p className="font-semibold">{lang === "bn" ? "এই বিষয় নিয়ে আরও পড়ুন" : "Further reading for this subject"}</p>
          <a href={extra.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-link underline">
            <ExternalLink className="size-4 shrink-0" aria-hidden />{extra.title}
          </a>
        </div>
      )}
    </div>
  );
}
