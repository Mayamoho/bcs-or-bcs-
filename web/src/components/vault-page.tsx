"use client";
// The Mistake Vault: every missed question until it is mastered.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExams } from "@/lib/session";
import type { VaultPage as Vault } from "@/lib/types";
import { useStart } from "./home-page";
import { cx, Button, FormError, LinkButton, Load, Pager, ProLock, Tabs } from "./ui";

/** The page with all missed questions. */
export function VaultPage() {
  const { t, n, subject } = useText();
  // which of the two lists is open
  const [status, setStatus] = useState<"active" | "mastered">("active");
  const [page, setPage] = useState(1);
  const vault = useQuery({ queryKey: ["vault", status, page], queryFn: () => api<Vault>(`/vault?status=${status}&page=${page}`), placeholderData: keepPreviousData });
  // may this learner retry, and is a retry running already?
  const retry = useExams().data?.find((m) => m.mode === "vault_retry");
  const start = useStart();
  return (
    <>
      <h1>{t("vaultTitle")}</h1>
      <Load query={vault}>
        {(v) => (
          <>
            <p className="mt-1 max-w-prose text-soft">{t("vaultIntro", { n: v.mastery_target })}</p>
            {/* Free: what Pro adds. A retry is running: continue. Otherwise: start one. */}
            <div className="my-5 grid justify-items-start gap-3">
              {retry?.pro_only ? (
                <ProLock text={t("lockVault")} />
              ) : retry?.running_attempt_id ? (
                <LinkButton href={`/exam/${retry.running_attempt_id}`}>{t("continue")}</LinkButton>
              ) : (
                <Button disabled={v.active === 0} busy={start.isPending} onClick={() => start.mutate({ mode: "vault_retry" })}>
                  {t("retryNow")}
                </Button>
              )}
              <FormError error={start.error} />
            </div>
            {/* two lists: still waiting, and mastered */}
            <Tabs
              label={t("vaultTitle")}
              value={status}
              onChange={(s) => {
                setStatus(s);
                // another list starts at its first page
                setPage(1);
              }}
              options={[["active", `${t("waiting")} ${n(v.active)}`], ["mastered", `${t("mastered")} ${n(v.mastered)}`]]}
            />
            {v.list.items.length === 0 ? (
              <p className="py-8 text-soft">{t(status === "active" ? "vaultEmpty" : "masteredEmpty")}</p>
            ) : (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {/* one row per question with its progress */}
                {v.list.items.map((q) => (
                  <li key={q.question_id} className="flex items-center gap-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium whitespace-pre-line">{q.body}</p>
                      <p className="text-sm text-soft">
                        {subject(q)}, {q.topic}, {t("missed", { n: q.wrong_count + q.skipped_count })}
                      </p>
                    </div>
                    <Streak done={status === "mastered" ? v.mastery_target : q.correct_streak} target={v.mastery_target} />
                  </li>
                ))}
              </ul>
            )}
            <Pager page={v.list.page} size={v.list.size} total={v.list.total} onPage={setPage} />
          </>
        )}
      </Load>
    </>
  );
}

/** One bubble for each correct answer in a row that is needed. */
function Streak({ done, target }: { done: number; target: number }) {
  const { n } = useText();
  return (
    <span role="img" aria-label={`${n(done)} / ${n(target)}`} className="flex shrink-0 gap-1">
      {Array.from({ length: target }, (_, i) => (
        <span key={i} className={cx("size-4 rounded-full border-2", i < done ? "border-good bg-good" : "border-print/50")} />
      ))}
    </span>
  );
}
