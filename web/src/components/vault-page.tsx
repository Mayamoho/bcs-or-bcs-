"use client";
// The Mistake Vault: every missed question, sorted by subject and topic, until it is mastered.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Flag, Flame, Footprints, Hourglass, SquareDashed } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExams } from "@/lib/session";
import { VAULT_SETS, type Shelves, type SubjectShelf, type TopicShelf, type VaultCount, type VaultItem, type VaultPage as Questions, type VaultSet } from "@/lib/types";
import { Meter } from "./bars";
import { toneAt, toneClass, type Tone } from "./blocks";
import { QuestionCount } from "./question-count";
import { Sources } from "./sources";
import { StartButton, type StartBody } from "./start";
import { BcsTag, Button, cx, FormError, LinkButton, Load, Pager, ProLock, Select, Tabs } from "./ui";

/** Which questions are on the screen: a subject, a topic or a set. Nothing means the shelves. */
type Scope = { subject_id?: number; topic_id?: number; set?: VaultSet };

const icons = { stubborn: Flame, almost: Footprints, skipped: SquareDashed, old: Hourglass, saved: Flag };
const linkClass = "inline-flex min-h-11 items-center font-medium text-link underline decoration-2 underline-offset-4";

/** Reads /vault?topic=12, ?subject=3 or ?set=saved. The address decides what is open, so other
    pages can lead to one shelf and the Back button works. */
function scopeOf(q: { get: (name: string) => string | null }): Scope | null {
  const set = VAULT_SETS.find((s) => s === q.get("set"));
  if (set) return { set };
  const [topic, subject] = [Number(q.get("topic")), Number(q.get("subject"))];
  return topic > 0 ? { topic_id: topic } : subject > 0 ? { subject_id: subject } : null;
}
const addressOf = (s: Scope) => (s.set ? `/vault?set=${s.set}` : s.topic_id ? `/vault?topic=${s.topic_id}` : `/vault?subject=${s.subject_id}`);

/** The page with all missed questions. */
export function VaultPage() {
  const { t, n, subject, topic } = useText();
  const router = useRouter();
  const scope = scopeOf(useSearchParams());
  const [size, setSize] = useState<number>();
  const [pace, setPace] = useState(0);
  const shelves = useQuery({ queryKey: ["vault", "shelves"], queryFn: () => api<Shelves>("/vault/shelves") });
  // may this learner retry, and is a retry running already?
  const mode = useExams().data?.find((m) => m.mode === "vault_retry");
  const open = (next: Scope) => router.push(addressOf(next));
  return (
    <>
      <h1>{t("vaultTitle")}</h1>
      <Load query={shelves}>
        {(v) => {
          const retry = { locked: !!mode?.pro_only, running: mode?.running_attempt_id, most: Math.min(size ?? mode?.question_count ?? 10, Math.max(1, v.active, v.saved)), pace };
          return (
            <>
              <p className="mt-1 max-w-prose text-soft">{t("vaultIntro", { n: v.mastery_target })}</p>
              {v.subjects.length > 0 && (
                <div className="mt-4">
                  <Select label={t("jumpVault")} value={scope ? addressOf(scope) : "/vault"} onChange={(e) => router.push(e.target.value)}>
                    <option value="/vault">{t("vaultTitle")}</option>
                    {VAULT_SETS.filter((key) => v.sets[key] || key === scope?.set).map((key) => (
                      <option key={key} value={addressOf({ set: key })}>{t(`set_${key}`)} ({n(v.sets[key] ?? 0)})</option>
                    ))}
                    {v.subjects.map((s) => (
                      <optgroup key={s.id} label={subject(s)}>
                        <option value={addressOf({ subject_id: s.id })}>{subject(s)} ({n(s.active)})</option>
                        {s.topics.map((x) => <option key={x.id} value={addressOf({ topic_id: x.id })}>{topic(x)} ({n(x.active)})</option>)}
                      </optgroup>
                    ))}
                  </Select>
                </div>
              )}
              {!retry.locked && !retry.running && mode && (v.active > 0 || v.saved > 0) && (
                <div className="box mt-5 grid gap-3 p-4 sm:grid-cols-2">
                  <QuestionCount label={t("retrySize")} value={retry.most} max={Math.min(200, Math.max(v.active, v.saved))} onChange={setSize} />
                  <Select label={t("retryPace")} value={pace} onChange={(e) => setPace(Number(e.target.value))}>
                    <option value={0}>{n(mode.duration_seconds / mode.question_count)} ({t("paceDefault")})</option>
                    {[20, 36, 60, 90, 120].filter((v) => v !== mode.duration_seconds / mode.question_count).map((v) => <option key={v} value={v}>{n(v)}</option>)}
                  </Select>
                  <p className="text-sm text-soft sm:col-span-2">{t("retryHelp")}</p>
                </div>
              )}
              {retry.running && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border-3 border-edge bg-marker-tint p-4">
                  <p>{t("runningOther")}</p>
                  <LinkButton href={`/exam/${retry.running}`}>{t("continue")}</LinkButton>
                </div>
              )}
              {scope ? <QuestionList key={addressOf(scope)} scope={scope} shelves={v} retry={retry} /> : <ShelfView shelves={v} retry={retry} onOpen={open} />}
            </>
          );
        }}
      </Load>
    </>
  );
}

type Retry = { locked: boolean; running?: string | null; most: number; pace: number };

/** The retry button of a shelf. It disappears when there is nothing to do or a retry is running. */
function RetryButton({ count, retry, scope, kind, mix }: { count: number; retry: Retry; scope: Scope; kind?: "main" | "quiet"; mix?: boolean }) {
  const { t } = useText();
  if (retry.locked || retry.running || !count) return null;
  const body: StartBody = { mode: "vault_retry", count: Math.min(retry.most, count), seconds_each: retry.pace, ...scope };
  return (
    <StartButton kind={kind} body={body}>
      {t(mix ? "retryMix" : "retryN", { n: Math.min(count, retry.most) })}
    </StartButton>
  );
}

// ---------------------------------------------------------------- the shelves

/** The whole vault: how much is mastered, the sets, and all subjects. */
function ShelfView({ shelves: v, retry, onOpen }: { shelves: Shelves; retry: Retry; onOpen: (s: Scope) => void }) {
  const { t, n } = useText();
  const all = v.active + v.mastered;
  if (!all && !v.saved)
    return (
      <div className="mt-6 grid justify-items-start gap-4">
        <p>{t("vaultEmpty")}</p>
        <LinkButton href="/home">{t("takeExam")}</LinkButton>
      </div>
    );
  return (
    <div className="mt-5 grid grid-cols-1 gap-10">
      <section className="box overflow-hidden">
        <div className="on-deep grid gap-4 bg-deep p-5 text-ink sm:p-6">
          <p className="font-head text-2xl leading-snug font-extrabold">{t("vaultDone", { a: v.mastered, b: all })}</p>
          <Meter share={all ? v.mastered / all : 0} label={t("vaultDone", { a: v.mastered, b: all })} className="h-4!" />
          <p className="flex flex-wrap gap-x-5">
            <span>{t("wrongN", { n: v.wrong })}</span>
            <span>{t("skippedN", { n: v.skipped })}</span>
          </p>
          {v.saved > 0 && <LinkButton kind="quiet" href="/vault?set=saved">{t("vaultRead")}</LinkButton>}
          <RetryButton count={v.active} retry={retry} scope={{}} mix />
        </div>
      </section>
      {retry.locked && <ProLock text={t("lockVault")} />}

      <section>
        <h2 className="mb-3 text-3xl">{t("setsTitle")}</h2>
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {VAULT_SETS.map((set) => {
            const Icon = icons[set];
            const count = v.sets[set] ?? 0;
            return (
              <li key={set} className={cx("flex gap-3 p-4", count ? "box" : "rounded-xl border border-dashed border-line text-soft")}>
                <Icon className={cx("mt-1 size-6 shrink-0", set === "saved" && count > 0 && "fill-marker")} aria-hidden />
                <div className="grid min-w-0 flex-1 content-start gap-1">
                  <p className="flex items-baseline justify-between gap-2 font-semibold">
                    {t(`set_${set}`)} <span className="font-head text-3xl leading-none font-extrabold tabular-nums">{n(count)}</span>
                  </p>
                  <p className="text-sm text-soft">{t(`set_${set}_t`)}</p>
                  {count > 0 && (
                    <div className="mt-1 flex flex-wrap items-start gap-x-4">
                      <RetryButton count={count} retry={retry} scope={{ set }} kind="quiet" />
                      <button type="button" className={linkClass} onClick={() => onOpen({ set })}>
                        {t("seeQuestions")}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="text-3xl">{t("shelvesTitle")}</h2>
        <p className="mt-1 mb-4 max-w-prose text-soft">{t("shelvesHint")}</p>
        <ul className="grid gap-5">
          {v.subjects.map((s, i) => (
            <SubjectRow key={s.id} shelf={s} tone={toneAt(i)} retry={retry} onOpen={onOpen} startOpen={i === 0} />
          ))}
        </ul>
      </section>
    </div>
  );
}

/** "3 wrong, 2 skipped", or "All mastered". */
function Waiting({ count: c }: { count: VaultCount }) {
  const { t } = useText();
  const words = [c.wrong > 0 && t("wrongN", { n: c.wrong }), c.skipped > 0 && t("skippedN", { n: c.skipped })].filter(Boolean).join(", ");
  return <span className={cx("text-sm", c.active ? "text-soft" : "font-medium text-good")}>{c.active ? words : t("allMastered")}</span>;
}

/** One subject. It opens and shows its topics. */
function SubjectRow({ shelf: s, tone, retry, onOpen, startOpen }: { shelf: SubjectShelf; tone: Tone; retry: Retry; onOpen: (s: Scope) => void; startOpen: boolean }) {
  const { t, subject } = useText();
  const [open, setOpen] = useState(startOpen);
  const all = s.active + s.mastered;
  return (
    <li className="box overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cx("grid w-full gap-2 p-4 text-left", toneClass(tone))}>
        <span className="flex items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
            <span>
              <span className="block font-head text-xl leading-tight font-bold">{subject(s)}</span>
              <Waiting count={s} />
            </span>
            <span className="text-sm text-soft">{t("inReal", { n: s.syllabus_marks })}</span>
          </span>
          <ChevronDown className={cx("size-5 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
        </span>
        {all > 0 && <Meter share={s.mastered / all} label={t("vaultDone", { a: s.mastered, b: all })} />}
      </button>
      {open && (
        <div className="border-t-3 border-edge p-4">
          <ul className="grid gap-3 md:grid-cols-2">
            {s.topics.map((x) => (
              <TopicCard key={x.id} shelf={x} retry={retry} onOpen={onOpen} />
            ))}
          </ul>
          {s.topics.length > 1 && s.active > 0 && (
            <div className="mt-4 flex flex-wrap items-start gap-x-4">
              <RetryButton count={s.active} retry={retry} scope={{ subject_id: s.id }} />
              <button type="button" className={linkClass} onClick={() => onOpen({ subject_id: s.id })}>
                {t("seeQuestions")}
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** One topic: a small set of its own. */
function TopicCard({ shelf: x, retry, onOpen }: { shelf: TopicShelf; retry: Retry; onOpen: (s: Scope) => void }) {
  const { t, topic } = useText();
  const all = x.active + x.mastered;
  return (
    <li className="grid content-start gap-2 rounded-lg border-2 border-edge bg-sheet p-4">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{topic(x)}</span> <Waiting count={x} />
      </p>
      {all > 0 && <Meter share={x.mastered / all} label={t("vaultDone", { a: x.mastered, b: all })} />}
      <p className="text-sm text-soft">{t("vaultDone", { a: x.mastered, b: all })}</p>
      <div className="flex flex-wrap items-start gap-x-4">
        <RetryButton count={x.active} retry={retry} scope={{ topic_id: x.id }} kind="quiet" />
        <button type="button" className={linkClass} onClick={() => onOpen({ topic_id: x.id })}>
          {t("seeQuestions")}
        </button>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------- the questions of one shelf

/** The questions of a subject, a topic or a set, to read and to learn. */
function QuestionList({ scope, shelves: v, retry }: { scope: Scope; shelves: Shelves; retry: Retry }) {
  const { t, n, subject, topic } = useText();
  const [status, setStatus] = useState<"active" | "mastered">("active");
  const [page, setPage] = useState(1);
  const filter = new URLSearchParams(Object.entries(scope).map(([k, value]) => [k, String(value)]));
  const list = useQuery({ queryKey: ["vault", status, filter.toString(), page], queryFn: () => api<Questions>(`/vault?status=${status}&page=${page}&${filter}`), placeholderData: keepPreviousData });
  // the name and the numbers of this shelf
  const group = v.subjects.find((s) => s.id === scope.subject_id || s.topics.some((x) => x.id === scope.topic_id));
  const shelf = scope.topic_id ? group?.topics.find((x) => x.id === scope.topic_id) : group;
  const title = scope.set ? t(`set_${scope.set}`) : shelf ? (scope.topic_id ? `${topic(shelf)}, ${subject(group!)}` : subject(shelf)) : t("vaultTitle");
  const count = scope.set ? (v.sets[scope.set] ?? 0) : (shelf?.active ?? 0);
  return (
    <section className="mt-4">
      <h2 className="text-3xl">{title}</h2>
      {scope.set && <p className="text-soft">{t(`set_${scope.set}_t`)}</p>}
      <div className="my-4 flex flex-wrap items-start gap-3">
        {status === "active" && <RetryButton count={count} retry={retry} scope={scope} />}
        {!scope.set && (
          <Tabs
            label={t("vaultTitle")}
            value={status}
            onChange={(s) => {
              setStatus(s);
              setPage(1); // another list starts at its first page
            }}
            options={[["active", `${t("waiting")} ${n(shelf?.active ?? 0)}`], ["mastered", `${t("mastered")} ${n(shelf?.mastered ?? 0)}`]]}
          />
        )}
      </div>
      {retry.locked && <ProLock text={t("lockVault")} />}
      <Load query={list}>
        {(q) => (
          <>
            {q.list.items.length === 0 && <p className="py-6 text-soft">{t(scope.set === "saved" ? "savedEmpty" : scope.set ? "emptySet" : status === "active" ? "allMastered" : "masteredEmpty")}</p>}
            <ul className="mt-4 grid gap-5">
              {q.list.items.map((x) => (
                <QuestionCard key={x.question_id} item={x} target={v.mastery_target} withTopic={!scope.topic_id} />
              ))}
            </ul>
            <Pager page={q.list.page} size={q.list.size} total={q.list.total} onPage={setPage} />
          </>
        )}
      </Load>
    </section>
  );
}

/** One question. The answer is hidden until the learner has thought about it. */
function QuestionCard({ item: x, target, withTopic }: { item: VaultItem; target: number; withTopic: boolean }) {
  const { t, n, subject, topic } = useText();
  const cache = useQueryClient();
  const unsave = useMutation({ mutationFn: () => api(`/vault/saved/${x.question_id}`, "DELETE"), onSuccess: () => cache.invalidateQueries({ queryKey: ["vault"] }) });
  const missed = x.wrong_count + x.skipped_count;
  const done = x.mastered ? target : x.correct_streak;
  return (
    <li className="box p-4">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
        {x.saved && <Flag className="size-4 fill-marker text-ink" aria-label={t("marked")} />}
        {withTopic && `${subject(x)}, ${topic(x)}`}
        {missed > 0 && <span>{t("missed", { n: missed })}</span>}
        <BcsTag no={x.bcs_no} />
      </p>
      <p className="mt-0.5 text-lg font-medium whitespace-pre-line">{x.body}</p>
      {/* how many of the needed right answers in a row are done */}
      {missed > 0 && (
        <div className="mt-2 flex max-w-60 items-center gap-3">
          <Meter share={done / target} label={`${t("mastered")}: ${n(done)} / ${n(target)}`} />
          <span className="shrink-0 text-sm text-soft tabular-nums">
            {n(done)}/{n(target)}
          </span>
        </div>
      )}
      <details className="mt-1">
        <summary className={linkClass}>{t("showAnswer")}</summary>
        <div className="grid gap-3 rounded border-2 border-edge bg-sheet p-4">
          <p className="text-lg font-semibold text-good">{x.answer}</p>
          {x.explanation && <p className="max-w-prose">{x.explanation}</p>}
          <Sources items={x.sources} subject={x.subject} search={x.body} />
        </div>
      </details>
      {x.saved && (
        <Button kind="text" busy={unsave.isPending} onClick={() => unsave.mutate()} className="px-0!">
          {t("unsave")}
        </Button>
      )}
      <FormError error={unsave.error} />
    </li>
  );
}
