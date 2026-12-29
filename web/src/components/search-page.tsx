"use client";
// Finds questions of the whole bank by a word. The API forgives spelling mistakes.
import { SearchX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useText } from "@/lib/i18n";
import { useSubjects } from "@/lib/session";
import { Badge } from "./blocks";
import { Reader } from "./reader";
import { SearchForm } from "./search-form";
import { menuClass } from "./ui";

/** Words to begin with. They show that names, topics and years all work. */
const ideas = { bn: ["সংবিধান", "রবীন্দ্রনাথ", "১৯৭১", "সমাস", "মুক্তিযুদ্ধ"], en: ["Shakespeare", "constitution", "1971", "novel", "poem"] };

const addressOf = (q: string, subject: number) => `/search?q=${encodeURIComponent(q)}${subject ? `&subject=${subject}` : ""}`;

/** The address holds the search, so Back and a reload bring the same list. */
export function SearchPage() {
  const { t, lang, n, subject } = useText();
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const only = Number(params.get("subject")) || 0;
  const subjects = useSubjects().data ?? [];
  const go = (text: string, subjectId: number) => router.replace(addressOf(text, subjectId), { scroll: false });
  return (
    <>
      <h1>{t("searchTitle")}</h1>
      <div className="mt-5 max-w-2xl">
        <SearchForm key={q} start={q} onSearch={(text) => go(text, only)} />
      </div>
      {q ? (
        <>
          <label className="mt-4 flex flex-wrap items-center gap-3 font-medium">
            {t("subject")}
            <select value={only} onChange={(e) => go(q, Number(e.target.value))} className={menuClass}>
              <option value={0}>{t("anySubject")}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {subject(s)}
                </option>
              ))}
            </select>
          </label>
          <Reader
            key={`${q}-${only}`}
            query={`q=${encodeURIComponent(q)}${only ? `&subject_id=${only}` : ""}`}
            heading={(total) => (
              <div role="status" className="min-w-0">
                {total > 0 ? (
                  <>
                    <h2 className="break-words">{t("searchFound", { n: total, q })}</h2>
                    <p className="text-soft">{t("readHint")}</p>
                  </>
                ) : (
                  <p className="flex items-center gap-3 text-lg">
                    <Badge icon={SearchX} /> <span className="min-w-0 break-words">{t("searchNone", { q })}</span>
                  </p>
                )}
              </div>
            )}
          />
        </>
      ) : (
        <section className="mt-8">
          <h2 className="mb-3 text-xl">{t("searchTry")}</h2>
          <ul className="flex flex-wrap gap-3">
            {ideas[lang].map((word) => (
              <li key={word}>
                <button type="button" onClick={() => go(word, 0)} className="press min-h-11 rounded-full border-3 border-edge bg-card px-4 font-semibold">
                  {word}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-soft">{t("qN", { n: n(subjects.reduce((sum, s) => sum + s.questions, 0)) })}</p>
        </section>
      )}
    </>
  );
}
