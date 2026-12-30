"use client";
// One exam or one topic of the question bank: practise against the clock, or read with answers.
import { useState } from "react";
import { QuestionCount } from "./question-count";
import { Layers, Timer } from "lucide-react";
import { useText } from "@/lib/i18n";
import { examDay, paperSize } from "@/lib/past";
import { useExams, usePastBank } from "@/lib/session";
import { Meter } from "./bars";
import { Badge, Shape, toneAt, toneClass } from "./blocks";
import { PastStart } from "./past-page";
import { Reader } from "./reader";
import { StartButton } from "./start";
import { cx, LinkButton, Load } from "./ui";

/** Give either an exam or a topic. */
export function PastSet({ bcs, topicId }: { bcs?: number; topicId?: number }) {
  const { t, ordinal, date, topic, subject } = useText();
  const bank = usePastBank();
  const [requested, setRequested] = useState<number>();
  const mode = useExams().data?.find((m) => m.mode === "past_bcs");
  return (
    <Load query={bank}>
      {(b) => {
        const paper = b.papers.findIndex((p) => p.bcs_no === bcs);
        const owner = b.subjects.findIndex((s) => s.topics.some((x) => x.id === topicId));
        const found = bcs ? b.papers[paper] : b.subjects[owner]?.topics.find((x) => x.id === topicId);
        if (!found) return <p>{t("emptySet")}</p>;
        const day = bcs ? examDay(bcs) : undefined;
        const tone = toneAt(bcs ? paper : owner);
        const label = t("pastRight", { a: found.right, b: found.questions });
        const filter = bcs ? { bcs_no: bcs } : { topic_id: topicId };
        const short = Math.min(requested ?? mode?.question_count ?? 10, found.questions);
        return (
          <>
            <section className={cx("box relative overflow-hidden p-5 sm:p-6", toneClass(tone))}>
              <Shape name="steps" plain className="absolute -right-6 -bottom-6 size-44" />
              <div className="relative">
                {/* an exam says when it was, a topic says to which subject it belongs */}
                <p>{bcs ? day && `${date(day)}. ${t("paperHad", { n: paperSize(bcs) })}` : subject(b.subjects[owner])}</p>
                <h1>{bcs ? t("bcsTag", { n: ordinal(bcs) }) : "name" in found && topic(found)}</h1>
                <div className="mt-4 max-w-md">
                  <Meter share={found.right / found.questions} label={label} />
                  <p className="mt-1.5 font-medium">{label}</p>
                </div>
              </div>
            </section>

            <section className="box mt-6 p-5">
              <div className="flex items-start gap-3">
                <Badge icon={Timer} />
                <div>
                  <h2>{t("timedTitle")}</h2>
                  <p className="max-w-prose text-soft">{t("timedText")}</p>
                </div>
              </div>
              <div className="mt-4">
                <PastStart>
                  <div className="mb-4 max-w-xs">
                    <QuestionCount value={short} max={Math.min(found.questions, 200)} onChange={setRequested} />
                  </div>
                  <div className="flex flex-wrap items-start gap-4">
                    <StartButton body={{ mode: "past_bcs", count: short, ...filter }}>{t("timedSome", { n: short })}</StartButton>
                    {/* a whole exam in one sitting */}
                    {bcs && found.questions > short && (
                      <StartButton kind="quiet" body={{ mode: "past_bcs", bcs_no: bcs, all: true }}>
                        {t("timedAll", { n: found.questions })}
                      </StartButton>
                    )}
                    {bcs && (
                      <LinkButton kind="quiet" href={`/play/cards?from=past&bcs=${bcs}`}>
                        <Layers className="size-5" aria-hidden /> {t("asCards")}
                      </LinkButton>
                    )}
                  </div>
                  {mode?.remaining_today != null && <p className="mt-3 text-sm text-soft">{t("leftToday", { n: mode.remaining_today })}</p>}
                </PastStart>
              </div>
            </section>

            <Reader key={`${bcs}-${topicId}`} query={bcs ? `bcs_no=${bcs}` : `topic_id=${topicId}`} />
          </>
        );
      }}
    </Load>
  );
}
