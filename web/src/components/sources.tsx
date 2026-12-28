"use client";
import { ExternalLink } from "lucide-react";
import { useText } from "@/lib/i18n";
import type { Source } from "@/lib/types";

/** Pages that confirm an answer. Without checked pages it offers a search in two encyclopedias. */
export function Sources({ items, search }: { items?: Source[]; search: string }) {
  const { t } = useText();
  const query = encodeURIComponent(search.slice(0, 90));
  const links = items?.length
    ? items
    : [
        { title: t("searchMore", { p: "বাংলাপিডিয়া" }), publisher: "bn.banglapedia.org", url: `https://bn.banglapedia.org/index.php?search=${query}` },
        { title: t("searchMore", { p: "উইকিপিডিয়া" }), publisher: "bn.wikipedia.org", url: `https://bn.wikipedia.org/w/index.php?search=${query}` },
      ];
  return (
    <div>
      <p className="font-semibold text-desh">{t("sources")}</p>
      <ul className="mt-1 grid gap-1">
        {links.map((s) => (
          <li key={s.url}>
            {/* noreferrer: the other site does not learn where the visitor came from */}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-desh">
              <ExternalLink className="size-4 shrink-0" aria-hidden />
              <span>
                <span className="font-medium underline underline-offset-4">{s.title}</span>
                <span className="text-soft">, {s.publisher}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!!items?.length && <p className="text-sm text-soft">{t("sourcesNote")}</p>}
    </div>
  );
}
