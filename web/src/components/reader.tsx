"use client";
// Questions for reading, with their answers: a past exam, a topic, or what a search has found.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookOpenText, Eye, EyeOff } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { LETTERS, type Card, type Letter, type List } from "@/lib/types";
import { Badge } from "./blocks";
import { Sources } from "./sources";
import { BcsTag, Bubble, Button, cx, Load, Pager, useLetter } from "./ui";

const SIZE = 10; // questions on one page

/** `query` is the part of the bank, as the API wants it. `heading` replaces the usual title and
    gets the number of questions. */
export function Reader({ query, heading }: { query: string; heading?: (total: number) => ReactNode }) {
  const { t } = useText();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false); // all answers are visible
  const top = useRef<HTMLElement>(null);
  const list = useQuery({ queryKey: ["study", query, page], queryFn: () => api<List<Card>>(`/study?${query}&size=${SIZE}&page=${page}`), placeholderData: keepPreviousData });
  return (
    <section ref={top} className="mt-10 scroll-mt-4">
      <Load query={list}>
        {(l) => (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {heading ? (
                heading(l.total)
              ) : (
                <div className="flex items-start gap-3">
                  <Badge icon={BookOpenText} />
                  <div>
                    <h2>{t("readTitle")}</h2>
                    <p className="text-soft">
                      {t("readHint")} {t("readFree")}
                    </p>
                  </div>
                </div>
              )}
              {l.total > 0 && (
                <Button kind="quiet" aria-pressed={open} onClick={() => setOpen(!open)}>
                  {open ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                  {t(open ? "allClosed" : "allOpen")}
                </Button>
              )}
            </div>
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

/** Keeps a question for later. It appears in the vault with the questions marked in an exam. */
function SaveButton({ id, saved }: { id: number; saved: boolean }) {
  const { t } = useText();
  const cache = useQueryClient();
  const change = useMutation({
    mutationFn: (next: boolean) => api(`/vault/saved/${id}`, next ? "PUT" : "DELETE"),
    onSuccess: () => Promise.all([cache.invalidateQueries({ queryKey: ["vault"] }), cache.invalidateQueries({ queryKey: ["study"] })]),
  });
  const on = change.isPending ? change.variables : saved; // changes at once and goes back if the request fails
  return (
    <button type="button" aria-pressed={on} title={t("savedNote")} disabled={change.isPending} onClick={() => change.mutate(!on)} className={cx("inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border-2 border-edge px-3 text-sm font-semibold", on ? "bg-marker text-black" : "bg-card hover:bg-sheet")}>
      <Bookmark className={cx("size-4", on && "fill-black")} aria-hidden /> {t(on ? "savedIt" : "saveIt")}
    </button>
  );
}

/** One question. The answer appears after a tap on an option, or when all answers are open. */
export function StudyCard({ card: q, number, open }: { card: Card; number: number; open: boolean }) {
  const { t, n, subject, topic } = useText();
  const letter = useLetter();
  const [mine, setMine] = useState<Letter | null>(null);
  const shown = open || mine !== null;
  const cache = useQueryClient();
  const read = useMutation({
    mutationFn: () => api(`/study/${q.question_id}/read`, "PUT"),
    onSuccess: () => Promise.all([
      cache.invalidateQueries({ queryKey: ["overview"] }),
      cache.invalidateQueries({ queryKey: ["streak"] }),
    ]),
  });
  return (
    <article className="box p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap items-center gap-x-2 pt-1.5 text-sm text-soft">
          {n(number)}. {[subject(q), topic(q)].filter(Boolean).join(", ")} <BcsTag no={q.bcs_no} />
        </p>
        <SaveButton id={q.question_id} saved={q.saved} />
      </div>
      {read.isError && <button className="min-h-11 text-link underline" onClick={() => read.mutate()}>{t("retryRead")}</button>}
      {read.isSuccess && <p role="status" className="text-sm text-good">{t("readDone")}</p>}
      <h3 className="mt-1 mb-3 font-sans leading-normal font-semibold whitespace-pre-line">{q.body}</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LETTERS.map((l) => {
          const right = shown && l === q.correct_option;
          const wrong = shown && l === mine && !right;
          return (
            <li key={l}>
              <button type="button" disabled={shown} onClick={() => { setMine(l); read.mutate(); }} className={cx("flex min-h-12 w-full items-center gap-3 rounded-lg border-2 border-edge py-1 pr-3 pl-1.5 text-left leading-snug", right ? "bg-good-tint font-semibold" : wrong ? "bg-bad-tint" : "bg-card enabled:hover:bg-sheet")}>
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
                <Sources items={q.sources} subject={q.subject} search={q.body} />
              </details>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
