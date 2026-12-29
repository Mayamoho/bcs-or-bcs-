"use client";
// The leaderboard: the best three on a podium, the list below, and always the learner's own row.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, EyeOff, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import type { Board, BoardRow, Period, User } from "@/lib/types";
import { Go, Shape, toneClass, type Tone } from "./blocks";
import { StartButton } from "./start";
import { Button, cx, FormError, Load, Tabs } from "./ui";

/** target 0 means everybody, otherwise only learners who prepare for that BCS. */
const useBoard = (period: Period, target: number) =>
  useQuery({ queryKey: ["board", period, target], queryFn: () => api<Board>(`/leaderboard?period=${period}${target ? `&target_bcs=${target}` : ""}`) });

export function BoardPage() {
  const { t, ordinal, date } = useText();
  const me = useMe();
  const [period, setPeriod] = useState<Period>("week");
  const [mine, setMine] = useState(false);
  const target = me.data?.target_bcs ?? 0;
  const board = useBoard(period, mine ? target : 0);
  return (
    <>
      <h1>{t("ranking")}</h1>
      <p className="mt-2 max-w-prose text-lg">{t("boardIntro")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Tabs label={t("boardPeriod")} value={period} onChange={setPeriod} options={(["week", "last", "month"] as const).map((p) => [p, t(`period_${p}`)])} />
        <Tabs label={t("boardWho")} value={mine ? "mine" : "all"} onChange={(v) => setMine(v === "mine")} options={[["all", t("boardAll")], ["mine", t("boardMine", { n: ordinal(target) })]]} />
      </div>
      <Load query={board}>
        {(b) => (
          <>
            <p className="mt-4 text-soft">
              {t("period", { a: date(b.from), b: date(b.to) })}, {t("learnersN", { n: b.learners })}
            </p>
            <MyPlace board={b} hidden={me.data?.on_board === false} />
            {b.rows.length === 0 ? <p className="mt-8 text-lg">{t("boardEmpty")}</p> : <Podium rows={b.rows.slice(0, 3)} />}
            {b.rows.length > 3 && (
              <ol className="box mt-6 divide-y-2 divide-edge overflow-hidden">
                {b.rows.slice(3).map((r, i) => (
                  <Row key={i} row={r} />
                ))}
              </ol>
            )}
          </>
        )}
      </Load>
      <section className="mt-10 grid gap-4 rounded-xl border-3 border-edge bg-card p-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 className="text-xl">{t("boardRuleTitle")}</h2>
          <p className="mt-1 max-w-prose">{t("boardRule")}</p>
          <p className="mt-2 max-w-prose text-soft">{t("boardPrivacy")}</p>
        </div>
        <HideButton />
      </section>
    </>
  );
}

/** What the learner should know first: the own place, and what is missing to the next one. */
function MyPlace({ board: b, hidden }: { board: Board; hidden: boolean }) {
  const { t, n } = useText();
  const words = hidden ? t("hiddenNote") : !b.me ? t("noPoints") : b.me.rank === 1 ? t("topPlace") : t("gapUp", { n: b.gap });
  return (
    <section className={cx("box relative mt-4 overflow-hidden p-5", toneClass("lilac"))}>
      <Shape name="steps" className="absolute -right-5 -bottom-5 size-36" />
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3">
        {b.me && !hidden && <span className="figure font-head text-7xl leading-none font-extrabold">{n(b.me.rank)}</span>}
        <div className="min-w-0 flex-1 basis-56">
          <h2>{b.me && !hidden ? t("myRank", { n: b.me.rank }) : t("ranking")}</h2>
          <p>{words}</p>
          {b.me && !hidden && (
            <p className="mt-1 font-semibold">
              {t("points", { n: b.me.points })}, {t("met", { a: b.me.right, b: b.me.answered })}
              {/* a share of three people says nothing, so it needs some more */}
              {b.learners >= 10 && b.me.rank > 1 && <span className="block">{t("ahead", { n: Math.floor(((b.learners - b.me.rank) / (b.learners - 1)) * 100) })}</span>}
            </p>
          )}
        </div>
        {!hidden && b.period !== "last" && <StartButton body={{ mode: "daily_practice" }}>{t("getPoints")}</StartButton>}
      </div>
    </section>
  );
}

/** Places one to three: the winner stands in the middle and highest. */
const stand: { tone: Tone; height: string; order: string }[] = [
  { tone: "yellow", height: "pt-5 pb-12", order: "order-2" },
  { tone: "sky", height: "pt-4 pb-8", order: "order-1" },
  { tone: "orange", height: "pt-4 pb-4", order: "order-3" },
];
function Podium({ rows }: { rows: BoardRow[] }) {
  const { t, n, ordinal } = useText();
  return (
    <ol className="mt-8 grid grid-cols-3 items-end gap-2 sm:gap-4">
      {rows.map((r, i) => (
        <li key={i} className={cx("min-w-0 text-center", stand[i].order)}>
          {i === 0 && <Crown className="mx-auto mb-1 size-10 fill-marker text-ink" aria-hidden />}
          <p className="font-head text-lg leading-tight font-extrabold break-words sm:text-xl">{r.name}</p>
          <p className="mb-2 text-sm text-soft">{r.is_me ? t("you") : t("bcsTag", { n: ordinal(r.target_bcs) })}</p>
          <div className={cx("box px-1", toneClass(stand[i].tone), stand[i].height)}>
            <p className="figure font-head text-5xl leading-none font-extrabold sm:text-7xl">{n(r.rank)}</p>
            <p className="mt-2 text-sm leading-tight font-semibold sm:text-base">{t("points", { n: r.points })}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One line of the list. The learner's own line is yellow. */
function Row({ row: r }: { row: BoardRow }) {
  const { t, n, ordinal } = useText();
  return (
    <li className={cx("flex min-h-15 items-center gap-3 px-3 py-2 sm:px-4", r.is_me && "bg-marker text-black")}>
      <span className="w-9 shrink-0 text-center font-head text-2xl leading-none font-extrabold tabular-nums">{n(r.rank)}</span>
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block font-semibold break-words">
          {r.name} {r.is_me && `(${t("you")})`}
        </b>
        <span className={cx("text-sm", !r.is_me && "text-soft")}>
          {t("bcsTag", { n: ordinal(r.target_bcs) })}, {t("met", { a: r.right, b: r.answered })}
        </span>
      </span>
      <b className="shrink-0 font-head text-xl tabular-nums">{n(r.points)}</b>
    </li>
  );
}

/** Nobody has to be on the list. */
function HideButton() {
  const { t } = useText();
  const me = useMe();
  const cache = useQueryClient();
  const change = useMutation({
    mutationFn: (show: boolean) => api<User>("/me/board", "PUT", { show }),
    onSuccess: (user) => {
      cache.setQueryData(["me"], user);
      void cache.invalidateQueries({ queryKey: ["board"] });
    },
  });
  if (!me.data) return null;
  const shown = me.data.on_board;
  return (
    <div className="grid justify-items-start gap-2">
      <Button kind="quiet" busy={change.isPending} onClick={() => change.mutate(!shown)}>
        {shown && <EyeOff className="size-5" aria-hidden />}
        {t(shown ? "hideMe" : "showMe")}
      </Button>
      <FormError error={change.error} />
    </div>
  );
}

/** On Home: the first three of this week and the own place. */
export function BoardPeek() {
  const { t, n } = useText();
  const board = useBoard("week", 0);
  const b = board.data;
  if (!b) return null;
  return (
    <section className={cx("box relative overflow-hidden p-5", toneClass("yellow"))}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2">
          <Trophy className="size-7 shrink-0" aria-hidden /> {t("bestNow")}
        </h2>
        <Link href="/leaderboard" aria-label={t("ranking")}>
          <Go />
        </Link>
      </div>
      {b.rows.length > 0 && (
        <ol className="mt-3 grid gap-2">
          {b.rows.slice(0, 3).map((r, i) => (
            <li key={i} className="flex items-center gap-3 rounded-lg border-3 border-edge bg-card px-3 py-1.5">
              <b className="w-6 text-center font-head text-xl leading-none">{n(r.rank)}</b>
              <span className="min-w-0 flex-1 truncate font-medium">
                {r.name} {r.is_me && `(${t("you")})`}
              </span>
              <b className="tabular-nums">{n(r.points)}</b>
            </li>
          ))}
        </ol>
      )}
      {b.me && <p className="mt-3 font-head text-lg leading-tight font-extrabold">{t("myRank", { n: b.me.rank })}</p>}
      <p className={b.me ? undefined : "mt-3"}>{!b.me ? t("noPoints") : b.me.rank === 1 ? t("topPlace") : t("gapUp", { n: b.gap })}</p>
    </section>
  );
}
