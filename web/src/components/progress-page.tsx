"use client";
// Progress over all exams.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import type { List, Overview, Summary } from "@/lib/types";
import { StakeChart, TrendChart } from "./charts";
import { ExamList } from "./exam-list";
import { GuessPanel } from "./guess-panel";
import { BubbleRow, LinkButton, Load, Pager, ProLock } from "./ui";

/** The page with all results over time. */
export function ProgressPage() {
  const { t, n, subject } = useText();
  // page of the exam list at the bottom
  const [page, setPage] = useState(1);
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/analytics/overview") });
  // the old page of the list stays visible while the next one loads
  const history = useQuery({ queryKey: ["history", page], queryFn: () => api<List<Summary>>(`/attempts?page=${page}&size=10`), placeholderData: keepPreviousData });
  return (
    <>
      <h1>{t("progress")}</h1>
      <Load query={overview}>
        {(o) =>
          // a new learner is invited to the first exam
          o.exams === 0 ? (
            <div className="mt-6 grid justify-items-start gap-4">
              <p>{t("noData")}</p>
              <LinkButton href="/home">{t("takeExam")}</LinkButton>
            </div>
          ) : (
            <>
              {/* the three main numbers */}
              <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-3">
                <Figure label={t("average")} value={`${n(Math.round(o.average_percent))}%`} />
                <Figure label={t("best")} value={`${n(Math.round(o.best_percent))}%`} />
                <Figure label={t("exams")} value={n(o.exams)} />
              </dl>
              <p className="mt-2 mb-7 max-w-prose text-sm text-soft">{o.is_pro && t("scoreNote")}</p>
              {/* Pro: chart, Guess Coach, marks at stake and topics. Free: a hint to the plans. */}
              {o.is_pro ? (
                <div className="mb-9 grid gap-9 lg:grid-cols-2">
                  {/* the API sends the newest exam first, the chart needs the oldest first */}
                  {!!o.trend?.length && (
                    <section>
                      <h2>{t("trend")}</h2>
                      <TrendChart exams={[...o.trend].reverse()} />
                    </section>
                  )}
                  <section>
                    <h2 className="mb-3">{t("guessCoach")}</h2>
                    {o.guess && <GuessPanel report={o.guess} />}
                  </section>
                  <section>
                    <h2>{t("stake")}</h2>
                    <p className="mt-1 mb-4 max-w-prose text-soft">{t("stakeIntro")}</p>
                    <StakeChart subjects={o.subjects ?? []} />
                  </section>
                  <section>
                    <h2 className="mb-4">{t("byTopic")}</h2>
                    <ul className="grid gap-3">
                      {/* the eight weakest topics */}
                      {(o.topics ?? []).slice(0, 8).map((x) => (
                        <li key={`${x.subject_id}${x.topic}`} className="flex items-center justify-between gap-3">
                          <span className="min-w-0 leading-tight">
                            {x.topic}
                            <span className="block text-sm text-soft">{subject(x)}</span>
                          </span>
                          <BubbleRow share={x.accuracy} />
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              ) : (
                <div className="mb-9">
                  <ProLock text={t("lockProgress")} />
                </div>
              )}
              {/* every exam, vault retries too */}
              <h2 className="mb-3">{t("history")}</h2>
              <Load query={history}>
                {(h) => (
                  <>
                    <ExamList items={h.items} />
                    <Pager page={h.page} size={h.size} total={h.total} onPage={setPage} />
                  </>
                )}
              </Load>
            </>
          )
        }
      </Load>
    </>
  );
}

/** One large number with its label. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="text-3xl font-bold tabular-nums font-stretch-[85%]">{value}</dd>
      <dt className="text-sm text-soft">{label}</dt>
    </div>
  );
}
