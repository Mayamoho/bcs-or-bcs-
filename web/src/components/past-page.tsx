"use client";
// Past BCS questions: a mix of all exams, one subject, or one exam at a time.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExams, useSubjects } from "@/lib/session";
import type { PastPaper } from "@/lib/types";
import { Meter } from "./bars";
import { StartButton } from "./start";
import { LinkButton, Load, Select } from "./ui";

export function PastPage() {
  const { t, n, ordinal, subject } = useText();
  const papers = useQuery({ queryKey: ["past-papers"], queryFn: () => api<PastPaper[]>("/past-papers") });
  const mode = useExams().data?.find((m) => m.mode === "past_bcs");
  const subjects = useSubjects().data ?? [];
  const [only, setOnly] = useState(0); // one subject, or 0 for all
  const usedUp = mode?.remaining_today === 0 || mode?.pro_only;
  const canStart = mode && !usedUp && !mode.running_attempt_id;
  return (
    <>
      <h1>{t("pastTitle")}</h1>
      <Load query={papers}>
        {(items) =>
          items.length === 0 ? (
            <p className="mt-4">{t("emptySet")}</p>
          ) : (
            <>
              <p className="mt-2 max-w-prose text-lg">{t("pastIntro", { n: items.reduce((sum, p) => sum + p.questions, 0), a: ordinal(items[items.length - 1].bcs_no), b: ordinal(items[0].bcs_no) })}</p>

              <section className="box mt-6 overflow-hidden">
                <div className="on-bright grid gap-4 bg-desh p-5 text-black sm:p-6">
                  <h2 className="text-3xl">{t("pastMix")}</h2>
                  {mode && (
                    <p className="text-lg">
                      {n(mode.question_count)} {t("questions")}, {n(mode.duration_seconds / 60)} {t("minutes")}
                    </p>
                  )}
                  {mode?.running_attempt_id ? (
                    <div className="grid justify-items-start gap-3">
                      <p>{t("pastRunning")}</p>
                      <LinkButton href={`/exam/${mode.running_attempt_id}`} kind="danger">
                        {t("continue")}
                      </LinkButton>
                    </div>
                  ) : usedUp ? (
                    <div className="grid justify-items-start gap-3">
                      <p>{t(mode?.pro_only ? "proOnly" : "noneLeft")}</p>
                      <LinkButton href="/pricing" kind="quiet">
                        {t("goPro")}
                      </LinkButton>
                    </div>
                  ) : (
                    <div className="grid max-w-md gap-4">
                      <Select label={t("subject")} value={only} onChange={(e) => setOnly(Number(e.target.value))}>
                        <option value={0}>{t("anySubject")}</option>
                        {subjects.filter((s) => s.questions > 0).map((s) => (
                          <option key={s.id} value={s.id}>
                            {subject(s)}
                          </option>
                        ))}
                      </Select>
                      <StartButton kind="danger" body={{ mode: "past_bcs", ...(only && { subject_id: only }) }}>
                        {t("start")}
                      </StartButton>
                      {mode?.remaining_today != null && <p className="text-sm">{t("leftToday", { n: mode.remaining_today })}</p>}
                    </div>
                  )}
                </div>
              </section>

              <h2 className="mt-12 mb-4 text-3xl">{t("pastByExam")}</h2>
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => {
                  const label = t("pastRight", { a: p.right, b: p.questions });
                  return (
                    <li key={p.bcs_no} className="box grid content-start gap-2.5 p-4">
                      <h3 className="text-2xl">{t("bcsTag", { n: ordinal(p.bcs_no) })}</h3>
                      <Meter share={p.right / p.questions} label={label} />
                      <p className="text-sm text-soft">{label}</p>
                      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                        {canStart && (
                          <StartButton kind="quiet" body={{ mode: "past_bcs", bcs_no: p.bcs_no }}>
                            {t("start")}
                          </StartButton>
                        )}
                        <Link href={`/play/cards?from=past&bcs=${p.bcs_no}`} className="inline-flex min-h-12 items-center font-medium text-leaf underline decoration-2 underline-offset-4">
                          {t("asCards")}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )
        }
      </Load>
    </>
  );
}
