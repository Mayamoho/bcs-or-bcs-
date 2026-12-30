"use client";
// Progress over all exams: the expected score, where marks are lost, the way to the target, topics, and the work done.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useMe, useSubjects } from "@/lib/session";
import { REAL } from "@/lib/stats";
import type { List, Overview, Shelves, Summary } from "@/lib/types";
import { StudyCalendar } from "./calendar";
import { TrendChart } from "./charts";
import { MetroLine } from "./deshi";
import { ExamList } from "./exam-list";
import { GuessLab } from "./guess-lab";
import { GuessPanel } from "./guess-panel";
import { Planner } from "./planner";
import { MarksList, TopicGroups } from "./stake";
import { cx, LinkButton, Load, ProLock } from "./ui";

/** The page with all results over time. */
export function ProgressPage() {
  const { t } = useText();
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/analytics/overview") });
  const shelves = useQuery({ queryKey: ["vault", "shelves"], queryFn: () => api<Shelves>("/vault/shelves") });
  const subjects = useSubjects();
  const me = useMe();
  const history = useQuery({ queryKey: ["history", "newest"], queryFn: () => api<List<Summary>>("/attempts?size=5") });
  return (
    <>
      <h1>{t("progress")}</h1>
      <Load query={overview}>
        {(o) =>
          // a new learner is invited to the first exam
          o.exams === 0 ? (
            <div className="mt-6 grid justify-items-start gap-4">
              <p>{t("noData")}</p>
              <LinkButton kind="quiet" href="/search?read=1">{t("studyNow")}</LinkButton>
              <Section title={t("calendar")}><StudyCalendar days={o.days} /></Section>
              <LinkButton href="/home">{t("takeExam")}</LinkButton>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-12">
              <div className="flex flex-wrap gap-x-5 font-medium text-link underline underline-offset-4">
                {o.is_pro && <a className="inline-flex min-h-11 items-center" href="#score-plan">{t("planner")}</a>}
                <a className="inline-flex min-h-11 items-center" href="#activity">{t("calendar")}</a>
                <a className="inline-flex min-h-11 items-center" href="#history">{t("lastExams")}</a>
              </div>
              <Journey overview={o} />

              {/* Pro: where marks are lost, the way to the target, and the topics. Free: a hint to the plans. */}
              {o.is_pro ? (
                <>
                  {subjects.data && (
                    <Section title={t("stakeTitle")}>
                      <MarksList subjects={subjects.data} tallies={o.subjects ?? []} score={o.projection?.score ?? 0} />
                    </Section>
                  )}
                  {subjects.data && me.data && (
                    <Section title={t("planner")}>
                      <div id="score-plan" className="scroll-mt-16"><Planner subjects={subjects.data} tallies={o.subjects ?? []} user={me.data} /></div>
                    </Section>
                  )}
                  <Section title={t("topicMap")}>
                    <TopicGroups subjects={o.subjects ?? []} topics={o.topics ?? []} shelves={shelves.data} />
                  </Section>
                </>
              ) : (
                <ProLock text={t("lockProgress")} />
              )}

              <Numbers overview={o} />

              <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
                <Section title={t("calendar")}>
                  <div id="activity" className="scroll-mt-16"><StudyCalendar days={o.days} /></div>
                </Section>
                {/* the API sends the newest exam first, the chart needs the oldest first */}
                {!!o.trend?.length && (
                  <Section title={t("trend")}>
                    <TrendChart exams={[...o.trend].reverse()} />
                    <p className="max-w-prose text-sm text-soft">{t("scoreNote")}</p>
                  </Section>
                )}
              </div>

              <div className="grid grid-cols-1 gap-12 lg:grid-cols-[3fr_2fr]">
                <Section title={t("whyGuess")}>
                  <GuessLab />
                </Section>
                {o.guess && (
                  <Section title={t("yourGuesses")}>
                    <GuessPanel report={o.guess} />
                  </Section>
                )}
              </div>

              {/* the newest exams, vault retries too */}
              <Section title={t("lastExams")}>
                <div id="history" className="scroll-mt-16" />
                <Load query={history}>
                  {(h) => (
                    <>
                      <ExamList items={h.items} />
                      <p className="mt-5">
                        <LinkButton href="/results" kind="quiet">
                          {t("resultsSee")}
                        </LinkButton>
                      </p>
                    </>
                  )}
                </Load>
              </Section>
            </div>
          )
        }
      </Load>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-3xl">{title}</h2>
      {children}
    </section>
  );
}

/** The expected score of the real exam as a journey on metro line 6. */
export function Journey({ overview: o, short }: { overview: Overview; short?: boolean }) {
  const { t, n } = useText();
  const goal = useMe().data?.target_score;
  const real = o.projection;
  const score = real ? real.score : Math.max(o.average_percent, 0) * 2; // Free: the average, simply doubled
  return (
    <section className="box overflow-hidden">
      <div className="on-deep h-full bg-deep p-5 text-ink sm:p-6">
        <h2>{t("ifToday")}</h2>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-head text-7xl leading-none font-extrabold tabular-nums">{n(Math.round(score))}</span>
          <span className="text-xl">{t("outOf")}</span>
          {real && <span>{t("range", { a: Math.round(real.low), b: Math.round(real.high) })}</span>}
        </p>
        <MetroLine score={score} low={real?.low} high={real?.high} goal={goal} />
        {short && (
          <Link href="/progress" className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">
            {t("seeProgress")}
          </Link>
        )}
        <p className={cx("mt-1 max-w-prose text-sm text-soft", short && "hidden")}>{real ? `${t("rangeNote")}${real.subjects < 10 ? ` ${t("rangeSome", { n: real.subjects })}` : ""}` : t("simpleNote")}</p>
      </div>
    </section>
  );
}

/** The most important numbers in one strip. */
function Numbers({ overview: o }: { overview: Overview }) {
  const { t, n } = useText();
  const cells = [
    [n(o.exams), t("exams")],
    [n(o.totals.questions), t("answeredQ")],
    [n(Math.round(o.totals.minutes / 6) / 10), t("hours")],
    [n(o.streak_days), t("streakDays")],
    [`${n(Math.round(o.average_percent))}%`, t("average")],
    [`${n(Math.round(o.best_percent))}%`, t("best")],
    [n(Math.round(o.totals.pace_seconds)), t("pace"), t("paceOk", { n: REAL.secondsEach })],
    [`−${n(o.totals.lost_marks)}`, t("lost")],
  ];
  return (
    <section>
      <h2 className="mb-3 text-3xl">{t("numbers")}</h2>
      <dl className="box grid grid-cols-2 gap-0.75 overflow-hidden bg-edge sm:grid-cols-4">
        {cells.map(([value, label, note]) => (
          <div key={label} className="flex flex-col-reverse justify-end bg-card p-4">
            <dt className="text-sm text-soft">
              {label}
              {note && <span className="block">{note}</span>}
            </dt>
            <dd className="font-head text-4xl leading-tight font-extrabold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
