"use client";
// The work for today. It needs no AI: mistakes first, then the most expensive subject, then speed.
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useCards, useExams } from "@/lib/session";
import { missions, type Mission } from "@/lib/stats";
import type { Overview, Shelves } from "@/lib/types";
import { Meter } from "./bars";
import { StartButton } from "./start";
import { cx, LinkButton, Load, Loading } from "./ui";

/** `lead`: the first open job gets the yellow button, because nothing on the page is more important. */
export function Missions({ lead }: { lead?: boolean }) {
  const { t, subject } = useText();
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/analytics/overview") });
  const shelves = useQuery({ queryKey: ["vault", "shelves"], queryFn: () => api<Shelves>("/vault/shelves") });
  const exams = useExams();
  const cards = useCards();
  // title and reason of a job
  const words = (m: Mission) => {
    const name = m.name ? subject(m.name) : t("anySubject");
    if (m.kind === "vault") return [t("m_vault", { n: m.count ?? 0, s: name }), t("m_vault_t")];
    if (m.kind === "practice") return [t("m_practice", { s: name }), t(m.name ? "m_practice_t" : "m_practice_new")];
    if (m.kind === "cards") return [t("m_cards", { n: m.count ?? 0 }), cards.data?.due ? t("m_cards_t", { n: cards.data.due }) : t("m_cards_new")];
    return m.kind === "mock" ? [t("m_mock"), t("m_mock_t")] : [t("m_run"), t("m_run_t")];
  };
  return (
    <section className="box p-5">
      <h2 className="text-2xl">{t("missionsTitle")}</h2>
      <Load query={overview}>
        {(o) => (
          <Load query={shelves}>
            {(v) => (
              <Load query={exams}>
                {(modes) => {
                  if (cards.isPending) return <Loading />;
                  // without flashcards the rest of the work is still there
                  const list = missions(o, v, modes, cards.data ?? null, new Date());
                  const done = list.filter((m) => m.done).length;
                  const first = lead && list.find((m) => !m.done);
                  const label = t("missionsDone", { a: done, b: list.length });
                  return (
                    <>
                      <div className="mt-2 flex items-center gap-3">
                        <Meter share={list.length ? done / list.length : 0} label={label} />
                        <span className="shrink-0 text-sm text-soft">{label}</span>
                      </div>
                      <ul className="mt-3 divide-y-2 divide-line">
                        {list.map((m) => {
                          const [title, why] = words(m);
                          return (
                            <li key={m.kind} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3">
                              <div className="flex min-w-0 flex-1 basis-60 gap-3">
                                <span aria-hidden className={cx("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded border-3 border-edge", m.done ? "bg-hit text-black" : "bg-card")}>
                                  {m.done && <Check className="size-4" strokeWidth={4} />}
                                </span>
                                <div>
                                  <p className="font-semibold">{title}</p>
                                  <p className="text-sm text-soft">{why}</p>
                                </div>
                              </div>
                              {m.done ? (
                                <span className="font-semibold text-good">{t("doneToday")}</span>
                              ) : m.kind === "cards" ? (
                                <LinkButton href="/play/cards" kind={m === first ? "main" : "quiet"}>
                                  {t("start")}
                                </LinkButton>
                              ) : (
                                <StartButton kind={m === first ? "main" : "quiet"} body={{ mode: m.mode, ...(m.subject_id && { subject_id: m.subject_id }), ...(m.topic_id && { topic_id: m.topic_id }) }}>
                                  {t("start")}
                                </StartButton>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      {list.length > 0 && done === list.length && <p className="font-medium">{t("allDone")}</p>}
                    </>
                  );
                }}
              </Load>
            )}
          </Load>
        )}
      </Load>
    </section>
  );
}
