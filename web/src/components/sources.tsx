"use client";
import { ExternalLink } from "lucide-react";
import { useText } from "@/lib/i18n";
import type { Source } from "@/lib/types";

import { lessonFor } from "@/lib/lessons";

/** An optional citation supports an answer. A lesson teaches the topic separately. */
export function Sources({ items, subject, topic }: { items?: Source[] | null; subject: string; topic: string }) {
  const { t, lang, n } = useText();
  const note = lessonFor(subject, topic);
  const links = items ?? [];
  if (!note && !links.length) return null;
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
      {note && (
        <div className="mt-2">
          <p className="font-semibold">{lang === "bn" ? "এই অধ্যায়ের বাংলা নোট" : "Bangla notes for this topic"}</p>
          <a href={note.pdf} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-link underline">
            <ExternalLink className="size-4 shrink-0" aria-hidden />
            <span lang="bn">{note.title}</span> · {lang === "bn" ? "পৃষ্ঠা" : "page"} {n(note.page)} (PDF)
          </a>
        </div>
      )}
    </div>
  );
}
