"use client";
// The AI Coach: weak points and a plan for seven days.
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useSubscription } from "@/lib/session";
import type { AiAnswer, Strategy } from "@/lib/types";
import { Bubble, Button, FormError, LinkButton, Load, ProLock } from "./ui";

/** The page of the AI Coach. */
export function CoachPage() {
  const { t, lang } = useText();
  const plan = useSubscription();
  const cache = useQueryClient();
  // one plan per language
  const key = ["strategy", lang];
  // The plan stays in memory while the app is open, so moving between pages does not use up requests.
  const saved = useQuery<AiAnswer<Strategy> | null>({ queryKey: key, queryFn: () => null, enabled: false, staleTime: Infinity, gcTime: Infinity });
  // asks the API for a plan and keeps it in memory
  const make = useMutation({
    mutationFn: () => api<AiAnswer<Strategy>>("/ai/study-strategy", "POST", { language: lang }),
    onSuccess: (answer) => cache.setQueryData(key, answer),
  });
  // the learner has answered too few questions for a plan
  const noData = make.error instanceof ApiError && make.error.code === "NOT_ENOUGH_DATA";
  return (
    <>
      <h1>{t("coachTitle")}</h1>
      <Load query={plan}>
        {(p) =>
          // Free learners read what Pro adds
          !p.is_pro ? (
            <div className="mt-5">
              <ProLock text={t("lockCoach")} />
            </div>
          ) : (
            <>
              <p className="mt-1 mb-5 max-w-prose text-soft">{t("coachIntro")}</p>
              {noData ? (
                <div className="grid justify-items-start gap-4">
                  <p>{t("needData")}</p>
                  <LinkButton href="/home">{t("takeExam")}</LinkButton>
                </div>
              ) : (
                <>
                  <Button kind={saved.data ? "quiet" : "main"} busy={make.isPending} onClick={() => make.mutate()}>
                    {t(make.isPending ? "explaining" : saved.data ? "newPlan" : "makePlan")}
                  </Button>
                  <div className="mt-3 empty:hidden">
                    <FormError error={make.error} />
                  </div>
                </>
              )}
              {/* the finished plan */}
              {saved.data && <Plan answer={saved.data} />}
            </>
          )
        }
      </Load>
    </>
  );
}

/** Shows the plan: headline, weak and strong subjects, seven days, advice. */
function Plan({ answer }: { answer: AiAnswer<Strategy> }) {
  const { t, n } = useText();
  const s = answer.content;
  return (
    <div aria-live="polite" className="mt-7 grid gap-8">
      <p className="max-w-prose text-2xl leading-snug font-semibold font-stretch-[90%]">{s.headline}</p>
      <div className="grid gap-8 lg:grid-cols-2">
        {/* weak subjects, the most important one first */}
        <section>
          <h2 className="mb-3">{t("weak")}</h2>
          <ul className="grid gap-3">
            {s.weaknesses.map((w) => (
              <li key={w.title}>
                <p className="font-semibold">{w.title}</p>
                <p className="text-soft">{w.detail}</p>
              </li>
            ))}
          </ul>
        </section>
        {/* strong subjects, if there are any */}
        {s.strengths.length > 0 && (
          <section>
            <h2 className="mb-3">{t("strong")}</h2>
            <ul className="grid gap-2">
              {s.strengths.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {/* one line per day */}
      <section>
        <h2 className="mb-3">{t("plan7")}</h2>
        <ol className="grid gap-px">
          {s.daily_plan.map((d) => (
            <li key={d.day} className="flex gap-4 border-t border-line py-3">
              <Bubble>{n(d.day)}</Bubble>
              <div className="min-w-0">
                <p className="font-semibold">{d.focus}</p>
                <p className="max-w-prose">{d.task}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {/* advice on guessing */}
      <section className="rounded-xl bg-sheet p-4">
        <h2>{t("tactic")}</h2>
        <p className="mt-1 max-w-prose">{s.exam_tactic}</p>
      </section>
      {/* who wrote it: Gemini or the built-in coach */}
      <p className="text-sm text-soft">{t(answer.origin === "gemini" ? "byGemini" : "byCoach")}</p>
    </div>
  );
}
