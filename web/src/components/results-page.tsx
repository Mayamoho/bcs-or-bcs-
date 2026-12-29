"use client";
// Every finished exam in one list, with two filters.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExamRules } from "@/lib/session";
import type { List, Summary } from "@/lib/types";
import { ExamList } from "./exam-list";
import { Load, menuClass, Pager, Tabs } from "./ui";

const SIZE = 20;
type Outcome = "all" | "passed" | "failed";

export function ResultsPage() {
  const { t, mode } = useText();
  const kinds = useExamRules().data ?? [];
  const [kind, setKind] = useState("");
  const [outcome, setOutcome] = useState<Outcome>("all");
  const [page, setPage] = useState(1);
  const query = `page=${page}&size=${SIZE}${kind && `&mode=${kind}`}${outcome === "all" ? "" : `&passed=${outcome === "passed"}`}`;
  const list = useQuery({ queryKey: ["history", query], queryFn: () => api<List<Summary>>(`/attempts?${query}`), placeholderData: keepPreviousData });
  return (
    <>
      <h1>{t("resultsTitle")}</h1>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <select
          aria-label={t("resultsKind")}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setPage(1);
          }}
          className={menuClass}
        >
          <option value="">{t("resultsAll")}</option>
          {kinds.map((k) => (
            <option key={k.mode} value={k.mode}>
              {mode(k.mode)}
            </option>
          ))}
        </select>
        <Tabs
          label={t("result")}
          value={outcome}
          onChange={(o) => {
            setOutcome(o);
            setPage(1);
          }}
          options={[["all", t("all")], ["passed", t("passed")], ["failed", t("failed")]]}
        />
      </div>
      <div className="mt-6">
        <Load query={list}>
          {(l) =>
            l.items.length === 0 ? (
              <p className="text-lg">{t("resultsNone")}</p>
            ) : (
              <>
                <ExamList items={l.items} />
                <Pager page={l.page} size={l.size} total={l.total} onPage={setPage} />
              </>
            )
          }
        </Load>
      </div>
    </>
  );
}
