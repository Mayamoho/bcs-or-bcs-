"use client";
// One exam or one topic of the question bank: practise against the clock, or read with answers.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpenText, Eye, EyeOff, Layers, Timer } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { examDay, paperSize } from "@/lib/past";
import { useExams, usePastBank } from "@/lib/session";
import { LETTERS, type Card, type Letter, type List } from "@/lib/types";
import { Meter } from "./bars";
import { Badge, Shape, toneAt, toneClass } from "./blocks";
import { PastStart } from "./past-page";
import { Sources } from "./sources";
import { StartButton } from "./start";
import { BcsTag, Bubble, Button, cx, LinkButton, Load, Pager, useLetter } from "./ui";

const SIZE = 10; // questions on one page

/** Give either an exam or a topic. */
export function PastSet({ bcs, topicId }: { bcs?: number; topicId?: number }) {
  const { t, ordinal, date, topic, subject } = useText();
  const bank = usePastBank();
  const mode = useExams().data?.find((m) => m.mode === "past_bcs");
  return (
    <Load query={bank}>
      {(b) => {
        const paper = b.papers.findIndex((p) => p.bcs_no === bcs);
        const owner = b.subjects.findIndex((s) => s.topics.some((x) => x.id === topicId));
        const found = bcs ? b.papers[paper] : b.subjects[owner]?.topics.find((x) => x.id === topicId);
        if (!found) return <p>{t("emptySet")}</p>;
        const day = bcs ? examDay(bcs) : undefined;
        const tone = toneAt(bcs ? paper : owner);
        const label = t("pastRight", { a: found.right, b: found.questions });
        const filter = bcs ? { bcs_no: bcs } : { topic_id: topicId };
        const short = Math.min(mode?.question_count ?? 20, found.questions);
        return (
          <>
            <section className={cx("box relative overflow-hidden p-5 sm:p-6", toneClass(tone))}>
              <Shape name="steps" plain className="absolute -right-6 -bottom-6 size-44" />
              <div className="relative">
                {/* an exam says when it was, a topic says to which subject it belongs */}
                <p>{bcs ? day && `${date(day)}. ${t("paperHad", { n: paperSize(bcs) })}` : subject(b.subjects[owner])}</p>
                <h1>{bcs ? t("bcsTag", { n: ordinal(bcs) }) : "name" in found && topic(found)}</h1>
                <div className="mt-4 max-w-md">
                  <Meter share={found.right / found.questions} label={label} />
                  <p className="mt-1.5 font-medium">{label}</p>
                </div>
              </div>
            </section>

            <section className="box mt-6 p-5">
              <div className="flex items-start gap-3">
                <Badge icon={Timer} />
                <div>
                  <h2>{t("timedTitle")}</h2>
                  <p className="max-w-prose text-soft">{t("timedText")}</p>
                </div>
              </div>
              <div className="mt-4">
                <PastStart>
                  <div className="flex flex-wrap items-start gap-4">
                    <StartButton body={{ mode: "past_bcs", ...filter }}>{t("timedSome", { n: short })}</StartButton>
                    {/* a whole exam in one sitting */}
                    {bcs && found.questions > short && (
                      <StartButton kind="quiet" body={{ mode: "past_bcs", bcs_no: bcs, all: true }}>
                        {t("timedAll", { n: found.questions })}
                      </StartButton>
                    )}
                    {bcs && (
                      <LinkButton kind="quiet" href={`/play/cards?from=past&bcs=${bcs}`}>
                        <Layers className="size-5" aria-hidden /> {t("asCards")}
                      </LinkButton>
                    )}
                  </div>
                  {mode?.remaining_today != null && <p className="mt-3 text-sm text-soft">{t("leftToday", { n: mode.remaining_today })}</p>}
                </PastStart>
              </div>
            </section>

            <Reader key={`${bcs}-${topicId}`} query={bcs ? `bcs_no=${bcs}` : `topic_id=${topicId}`} />
          </>
        );
      }}
    </Load>
  );
}

/** The questions for reading, ten on a page. */
function Reader({ query }: { query: string }) {
  const { t } = useText();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); // all answers are visible
  const top = useRef<HTMLElement>(null);
  const list = useQuery({ queryKey: ["study", query, page], queryFn: () => api<List<Card>>(`/study?${query}&size=${SIZE}&page=${page}`), placeholderData: keepPreviousData });
  return (
    <section ref={top} className="mt-10 scroll-mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Badge icon={BookOpenText} />
          <div>
            <h2>{t("readTitle")}</h2>
            <p className="text-soft">
              {t("readHint")} {t("readFree")}
            </p>
          </div>
        </div>
        <Button kind="quiet" aria-pressed={open} onClick={() => setOpen(!open)}>
          {open ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          {t(open ? "allClosed" : "allOpen")}
        </Button>
      </div>
      <Load query={list}>
        {(l) => (
          <>
            <ol className="mt-5 grid gap-5">
              {l.items.map((q, i) => (
                <li key={q.question_id}>
                  <StudyCard card={q} number={(page - 1) * SIZE + i + 1} open={open} />
                </li>
              ))}
            </ol>
            <Pager
              page={page}
              size={SIZE}
              total={l.total}
              onPage={(p) => {
                setPage(p);
                top.current?.scrollIntoView(); // the next page begins at its first question
              }}
            />
          </>
        )}
      </Load>
    </section>
  );
}

/** One question. The answer appears after a tap on an option, or when all answers are open. */
function StudyCard({ card: q, number, open }: { card: Card; number: number; open: boolean }) {
  const { t, n, subject, topic } = useText();
  const letter = useLetter();
  const [mine, setMine] = useState<Letter | null>(null);
  const shown = open || mine !== null;
  return (
    <article className="box p-4 sm:p-5">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
        {n(number)}. {[subject(q), topic(q)].filter(Boolean).join(", ")} <BcsTag no={q.bcs_no} />
      </p>
      <h3 className="mt-1 mb-3 font-sans leading-normal font-semibold whitespace-pre-line">{q.body}</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LETTERS.map((l) => {
          const right = shown && l === q.correct_option;
          const wrong = shown && l === mine && !right;
          return (
            <li key={l}>
              <button type="button" disabled={shown} onClick={() => setMine(l)} className={cx("flex min-h-12 w-full items-center gap-3 rounded-lg border-2 border-edge py-1 pr-3 pl-1.5 text-left leading-snug", right ? "bg-good-tint font-semibold" : wrong ? "bg-bad-tint" : "bg-card enabled:hover:bg-sheet")}>
                <Bubble tone={right ? "good" : wrong ? "bad" : "empty"} size="size-8" className="text-sm">
                  {right ? "✓" : wrong ? "✕" : letter(l)}
                </Bubble>
                <span className="min-w-0 break-words">{q.options[l]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {shown && (
          <div className="mt-4 rounded-lg border-2 border-edge bg-sheet p-3.5">
            {mine && <p className={cx("font-semibold", mine === q.correct_option ? "text-good" : "text-bad")}>{mine === q.correct_option ? t("rightNow") : t("notRight", { l: letter(q.correct_option) })}</p>}
            <p className="max-w-prose">{q.explanation}</p>
            {q.simple_example && (
              <p className="mt-2 max-w-prose">
                <b className="font-semibold text-link">{t("example")}: </b>
                {q.simple_example}
              </p>
            )}
            {!!q.sources?.length && (
              <details className="mt-1">
                <summary className="inline-flex min-h-11 items-center text-sm text-link underline underline-offset-4">{t("sources")}</summary>
                <Sources items={q.sources} search={q.body} />
              </details>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
