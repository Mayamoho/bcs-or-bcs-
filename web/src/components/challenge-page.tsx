"use client";
// Challenges: make one, send the link, and compare the scores. Everybody plays the same questions at
// any time, so nobody has to wait for the other.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Crown, Hourglass, Swords } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useChallenges, useExams, useSubjects } from "@/lib/session";
import type { Challenge, ChallengeBoard, ChallengeRow, Invitation } from "@/lib/types";
import { Badge, Shape, toneAt, toneClass } from "./blocks";
import { QuestionCount } from "./question-count";
import { ShareButton } from "./share";
import { Button, cx, FormError, LimitError, LinkButton, Load, Select } from "./ui";

/** "10 questions, 6 minutes, All subjects" */
export function useFacts() {
  const { t, subject, lang, n } = useText();
  return (c: Invitation) => {
    const topics = lang === "bn" ? c.topics_bn || c.topics : c.topics;
    const duration = c.seconds % 60 ? t("challengeSeconds", { m: Math.floor(c.seconds / 60), s: c.seconds % 60 }) : `${n(c.seconds / 60)} ${t("minutes")}`;
    return [`${n(c.questions)} ${t("questions")}`, duration, c.subject ? subject(c) : t("anySubject"), topics].filter(Boolean).join(" · ");
  };
}

/** The first page: a new challenge, and the list of old ones. */
export function ChallengePage() {
  const { t } = useText();
  const list = useChallenges();
  return (
    <>
      <h1>{t("challengeTitle")}</h1>
      <p className="mt-2 max-w-prose text-lg">{t("challengeIntro")}</p>
      <Maker />
      <section className="mt-10">
        <h2 className="mb-3">{t("challengeMine")}</h2>
        <Load query={list}>
          {(items) =>
            items.length === 0 ? (
              <p className="text-soft">{t("challengeNone")}</p>
            ) : (
              <ul className="box divide-y-2 divide-edge overflow-hidden">
                {items.map((c, i) => (
                  <Line key={c.code} challenge={c} tone={i} />
                ))}
              </ul>
            )
          }
        </Load>
      </section>
    </>
  );
}

/** Chooses a subject and makes a new challenge. */
function Maker() {
  const { t, subject, topic } = useText();
  const router = useRouter();
  const cache = useQueryClient();
  const subjects = useSubjects().data ?? [];
  const [only, setOnly] = useState(0);
  const [ids, setIds] = useState<number[]>([]);
  const [requested, setRequested] = useState<number>();
  const rule = useExams().data?.find((x) => x.mode === "challenge");
  const selected = subjects.find((s) => s.id === only);
  const topics = selected?.topics?.filter((x) => x.questions > 0) ?? [];
  const available = ids.length ? topics.filter((x) => ids.includes(x.id)).reduce((sum, x) => sum + x.questions, 0)
    : selected?.questions ?? subjects.reduce((sum, x) => sum + x.questions, 0);
  const count = Math.min(available, requested ?? rule?.question_count ?? 10, 100);
  const seconds = rule ? Math.max(60, Math.floor(rule.duration_seconds * count / rule.question_count)) : 0;
  const make = useMutation({
    mutationFn: () => api<{ code: string }>("/challenges", "POST", { subject_id: only, topic_ids: ids, count }),
    onSuccess: ({ code }) => {
      void cache.invalidateQueries({ queryKey: ["challenges"] });
      router.push(`/challenge/${code}`);
    },
  });
  return (
    <section className="box mt-6 overflow-hidden">
      <div className="on-deep relative grid gap-4 overflow-hidden bg-deep p-5 text-ink sm:p-6">
        <Shape name="sun" className="absolute -top-10 -right-10 size-36 sm:size-48" fill="#ffb155" />
        <h2 className="relative pr-24 text-3xl">{t("challengeNew")}</h2>
        <div className="relative grid max-w-md gap-4">
          <Select label={t("subject")} value={only} onChange={(e) => { setOnly(Number(e.target.value)); setIds([]); }}>
            <option value={0}>{t("anySubject")}</option>
            {subjects.filter((s) => s.questions > 0).map((s) => (
              <option key={s.id} value={s.id}>
                {subject(s)}
              </option>
            ))}
          </Select>
          {topics.length > 0 && (
            <details className="rounded-lg border border-white/40 px-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t("studyTopics")} · {ids.length ? ids.map((id) => topic(topics.find((x) => x.id === id) ?? {})).join(", ") : t("allTopics")}</summary>
              <p className="mb-2 text-sm">{t("pickTopics")}</p>
              <div className="max-h-64 overflow-y-auto pb-2">
                {topics.map((x) => (
                  <label key={x.id} className="flex min-h-11 items-center gap-3 px-1">
                    <input className="size-5" type="checkbox" checked={ids.includes(x.id)} onChange={() => setIds(ids.includes(x.id) ? ids.filter((id) => id !== x.id) : [...ids, x.id])} />
                    {topic(x)}
                  </label>
                ))}
              </div>
            </details>
          )}
          {available > 0 && <QuestionCount max={Math.min(100, available)} value={count} onChange={setRequested} />}
          <p role="status">{t("availableCount", { n: available })} · {t("challengeSeconds", { m: Math.floor(seconds / 60), s: seconds % 60 })}</p>
          <Button disabled={!count || !rule} busy={make.isPending} onClick={() => make.mutate()} className="justify-self-start">
            {t("challengeMake")}
          </Button>
          <FormError error={make.error} />
        </div>
      </div>
    </section>
  );
}

/** One line of the list. It opens the board. */
function Line({ challenge: c, tone }: { challenge: Challenge; tone: number }) {
  const { t, date } = useText();
  const facts = useFacts();
  const state = c.finished ? t("challengeDone") : !c.open ? t("challengeClosed") : c.attempt_id ? t("challengePlaying") : t("challengeOpen", { d: date(c.closes_at) });
  return (
    <li>
      <Link href={`/challenge/${c.code}`} className="flex min-h-18 items-center gap-3 px-3 py-2.5 hover:bg-sheet sm:px-4">
        <span aria-hidden className={cx("flex size-11 shrink-0 items-center justify-center rounded-lg border-3 border-[#0c0912]", toneClass(toneAt(tone)))}>
          <Swords className="size-5.5" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <b className="block font-semibold break-words">{c.is_mine ? t("challengeYours") : t("challengeBy", { name: c.by })}</b>
          <span className="text-sm text-soft">
            {facts(c)}, {t("challengePlayersN", { n: c.players })}
          </span>
        </span>
        <span className="max-w-24 text-right text-sm leading-tight sm:max-w-none">{state}</span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}

// ---------------------------------------------------------------- one challenge

export function ChallengeBoardPage({ code }: { code: string }) {
  const { t } = useText();
  const board = useQuery({ queryKey: ["challenge", code], queryFn: () => api<ChallengeBoard>(`/challenges/${code}`), refetchInterval: 30_000 }); // friends may be playing right now
  if (board.error instanceof ApiError && board.error.status === 404) return <Missing />;
  return <Load query={board}>{(b) => <Board board={b} />}</Load>;

  function Missing() {
    return (
      <div className="grid justify-items-start gap-4">
        <h1>{t("challengeNav")}</h1>
        <p className="text-lg">{t("challengeGone")}</p>
        <LinkButton href="/challenge">{t("challengeNew")}</LinkButton>
      </div>
    );
  }
}

function Board({ board: b }: { board: ChallengeBoard }) {
  const { t, date } = useText();
  const facts = useFacts();
  const me = b.rows.find((r) => r.is_me);
  const place = me?.rank === 1 ? (b.rows.length > 1 ? t("challengeWon") : t("challengeDone")) : t("challengePlace", { n: me?.rank ?? 0 });
  return (
    <>
      <section className="box overflow-hidden">
        <div className="on-deep relative grid justify-items-start gap-4 overflow-hidden bg-deep p-5 text-ink sm:p-7">
          <Shape name="sun" className="absolute -top-12 -right-12 size-40 sm:size-56" fill="#ffb155" />
          <div className="relative pr-24">
            <p className="font-semibold">{b.is_mine ? t("challengeYours") : t("challengeBy", { name: b.by })}</p>
            <h1>{b.finished ? place : t("challengeTitle")}</h1>
            <p className="mt-2 text-lg">{facts(b)}</p>
            <p className="text-sm">{b.open ? t("challengeOpen", { d: date(b.closes_at) }) : t("challengeClosed")}</p>
          </div>
          <div className="relative flex flex-wrap items-start gap-4">
            {!b.finished && (b.open || b.attempt_id) && <Play board={b} />}
            {b.open && <ShareButton kind={b.finished ? "main" : "quiet"} text={`${facts(b)}. ${t("challengeText")}`} path={`/c/${b.code}`} label={t("challengeSend")} />}
            {(b.finished || !b.open) && (
              <LinkButton href="/challenge" kind={b.open ? "quiet" : "main"}>
                {t(b.finished && !b.is_mine ? "challengeRival" : "challengeNew")}
              </LinkButton>
            )}
          </div>
          {/* for everybody whose phone has no share menu */}
          {b.open && (
            <p className="relative max-w-full text-sm">
              {t("challengeLink")}: <span className="font-semibold break-all select-all">{typeof window === "undefined" ? "" : window.location.host}/c/{b.code}</span>
            </p>
          )}
        </div>
      </section>
      <section className="mt-8">
        <h2 className="mb-3">{t("challengePlayers")}</h2>
        {b.rows.length === 0 ? (
          <p className="text-soft">{t("challengeAlone")}</p>
        ) : (
          <ol className="box divide-y-2 divide-edge overflow-hidden">
            {b.rows.map((r, i) => (
              <Player key={i} row={r} />
            ))}
          </ol>
        )}
        {!b.finished && b.rows.length > 0 && <p className="mt-3 text-soft">{t("challengeWait")}</p>}
        {b.finished && b.attempt_id && (
          <p className="mt-4">
            <LinkButton href={`/result/${b.attempt_id}`} kind="quiet">
              {t("review")}
            </LinkButton>
          </p>
        )}
      </section>
    </>
  );
}

/** Starts the learner's own exam, or goes on with it. */
function Play({ board: b }: { board: ChallengeBoard }) {
  const { t } = useText();
  const router = useRouter();
  const cache = useQueryClient();
  const mode = useExams().data?.find((m) => m.mode === "challenge");
  const start = useMutation({
    mutationFn: () => api<{ id: string }>(`/challenges/${b.code}/start`, "POST"),
    onSuccess: ({ id }) => {
      void cache.invalidateQueries({ queryKey: ["exams"] });
      router.push(`/exam/${id}`);
    },
  });
  if (b.attempt_id) return <LinkButton href={`/exam/${b.attempt_id}`}>{t("challengeGoOn")}</LinkButton>;
  if (mode?.running_attempt_id)
    return (
      <div className="grid justify-items-start gap-2">
        <p>{t("challengeOther")}</p>
        <LinkButton href={`/exam/${mode.running_attempt_id}`}>{t("continue")}</LinkButton>
      </div>
    );
  return (
    <div className="grid justify-items-start gap-2">
      <Button busy={start.isPending} onClick={() => start.mutate()}>
        {t("challengePlay")}
      </Button>
      <LimitError error={start.error} />
    </div>
  );
}

/** One player. The learner's own line is yellow. */
function Player({ row: r }: { row: ChallengeRow }) {
  const { t, n } = useText();
  const known = r.points !== null && r.seconds !== null;
  return (
    <li className={cx("flex min-h-16 items-center gap-3 px-3 py-2 sm:px-4", r.is_me && "bg-marker text-black")}>
      <span className="flex w-10 shrink-0 justify-center font-head text-2xl leading-none font-extrabold tabular-nums">
        {r.rank === 1 ? <Crown className="size-7 fill-[#ffb155] text-black" aria-label={n(1)} /> : r.rank ? n(r.rank) : <Hourglass className={cx("size-5", !r.is_me && "text-soft")} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block font-semibold break-words">
          {r.name} {r.is_me && `(${t("you")})`}
        </b>
        <span className={cx("text-sm", !r.is_me && "text-soft")}>{known ? t("challengeSeconds", { m: Math.floor(r.seconds! / 60), s: r.seconds! % 60 }) : t(r.finished ? "challengeDone" : "challengePlaying")}</span>
      </span>
      {known && <b className="shrink-0 font-head text-xl tabular-nums">{t("points", { n: r.points! })}</b>}
    </li>
  );
}

/** On the result page of a challenge: the way to the board. */
export function ChallengeLink({ attemptId }: { attemptId: string }) {
  const { t } = useText();
  const found = useChallenges().data?.find((c) => c.attempt_id === attemptId);
  if (!found) return null;
  return (
    <section className={cx("box mt-6 flex flex-wrap items-center gap-4 p-4", toneClass("orange"))}>
      <Badge icon={Swords} />
      <p className="min-w-0 flex-1 basis-48 font-head text-xl leading-tight font-extrabold">{t("challengeSee")}</p>
      <LinkButton href={`/challenge/${found.code}`}>{t("ranking")}</LinkButton>
    </section>
  );
}
