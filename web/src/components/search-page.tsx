"use client";
// Finds questions of the whole bank by a word. The API forgives spelling mistakes.
import Link from "next/link";
import { books } from "@/lib/lessons";
import { Lesson } from "./lesson";
import { SearchX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { reading, resourceTitle } from "@/lib/reading";
import { useText } from "@/lib/i18n";
import { usePastBank, useSubjects } from "@/lib/session";
import { Badge } from "./blocks";
import { Reader } from "./reader";
import { SearchForm } from "./search-form";
import { Select } from "./ui";

/** Words to begin with. They show that names, topics and years all work. */
const ideas = { bn: ["সংবিধান", "রবীন্দ্রনাথ", "১৯৭১", "সমাস", "মুক্তিযুদ্ধ"], en: ["Shakespeare", "constitution", "1971", "novel", "poem"] };

/** The address holds the search, so Back and a reload bring the same list. */
export function SearchPage() {
  const { t, lang, n, subject, topic, ordinal } = useText();
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const catalog = useSubjects();
  const subjects = catalog.data ?? [];
  const slug = params.get("lesson");
  const name = Object.keys(books).find(key => books[key].slug === slug);
  const only = Number(params.get("subject")) || subjects.find(s => s.name === name)?.id || 0;
  const papers = usePastBank().data?.papers ?? [];
  const selected = subjects.find((s) => s.id === only);
  const topics = selected?.topics ?? [];
  const shelf = selected && reading[selected.name];
  const part = Number(params.get("topic")) || topics.find(t => t.name === params.get("unit"))?.id || 0;
  const unit = topics.find(t => t.id === part);
  const paper = Number(params.get("bcs")) || 0;
  const go = (text: string, subjectId = only, topicId = part, bcs = paper) => {
    const next = new URLSearchParams();
    if (text) next.set("q", text);
    if (subjectId) next.set("subject", String(subjectId));
    if (topicId) next.set("topic", String(topicId));
    if (bcs) next.set("bcs", String(bcs));
    router.replace(next.size ? `/search?${next}` : "/search", { scroll: false });
  };
  const query = `q=${encodeURIComponent(q)}&subject_id=${only}&topic_id=${part}&bcs_no=${paper}`;
  const browsing = !!(q || only || paper || part || params.get("read"));
  return (
    <>
      <h1>{t(q ? "searchTitle" : "studyNow")}</h1>
      {!q && <p className="mt-2 max-w-prose text-soft">{t("studyLead")}</p>}
      <Link className="inline-flex min-h-11 items-center font-semibold text-link underline" href="/study">{lang === "bn" ? "সব বিষয়ের বাংলা নোট ও পিডিএফ" : "Browse all Bangla lessons and PDFs"}</Link>
      <div className="mt-2 max-w-2xl">
        <SearchForm key={q} start={q} onSearch={(text) => go(text, only)} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select label={t("subject")} value={only} onChange={(e) => go(q, Number(e.target.value), 0)}>
          <option value={0}>{t("anySubject")}</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{subject(s)}</option>)}
        </Select>
        <Select label={t("studyTopics")} disabled={!only} value={part} onChange={(e) => go(q, only, Number(e.target.value))}>
          <option value={0}>{t("allTopics")}</option>
          {topics.filter((x) => x.questions).map((x) => <option key={x.id} value={x.id}>{topic(x)}</option>)}
        </Select>
        <Select label={t("pastTitle")} value={paper} onChange={(e) => go(q, only, part, Number(e.target.value))}>
          <option value={0}>{t("all")}</option>
          {papers.map((p) => <option key={p.bcs_no} value={p.bcs_no}>{t("bcsTag", { n: ordinal(p.bcs_no) })}</option>)}
        </Select>
      </div>
      {selected && unit && <Lesson key={unit.id} subject={selected.name} topic={unit.name} />}
      {shelf && !unit && (
        <details className="box mt-3 px-4" key={only}>
          <summary className="cursor-pointer py-3 font-semibold">{lang === "bn" ? "এই বিষয়ের পাঠ ও অনুশীলন" : "Subject reading and practice"}</summary>
          <p className="max-w-prose">{shelf.prompt[lang]}</p>
          <ul className="my-2">
            {shelf.pages.map((p) => <li key={p.url}>
              <a className="inline-flex min-h-11 items-center break-words text-link underline" href={p.url} target="_blank" rel="noopener noreferrer">{resourceTitle(p, lang)}</a>
            </li>)}
          </ul>
          <p className="mb-3 text-sm text-soft">{lang === "bn" ? "পড়া শেষে নিচের প্রশ্নগুলো চেষ্টা করুন। সময়ের কোনো বাধা নেই।" : "Try the questions below when you’re ready. There’s no timer."}</p>
        </details>
      )}
      <div id="practice" className="scroll-mt-12" />
      {slug && !unit ? (
        <p role="status">{catalog.isLoading ? t("loading") : lang === "bn" ? "এই অধ্যায়ের প্রশ্ন পাওয়া যায়নি। ওপর থেকে অন্য অধ্যায় বেছে নিন।" : "This topic is unavailable. Choose another topic above."}</p>
      ) : browsing ? (
        <>
          <button className="min-h-11 font-medium text-link underline" onClick={() => go("", 0, 0, 0)}>{t("clearFilters")}</button>
          <Reader
            key={query}
            query={query}
            heading={(total) => (
              <div role="status" className="min-w-0">
                {total > 0 ? (
                  <>
                    <h2 className="break-words">{q ? t("searchFound", { n: total, q }) : t("readMatches", { n: total })}</h2>
                    <p className="text-soft">{t("readHint")}</p>
                  </>
                ) : (
                  <p className="flex items-center gap-3 text-lg">
                    <Badge icon={SearchX} /> <span className="min-w-0 break-words">{q ? t("searchNone", { q }) : t("noMatches")}</span>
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
