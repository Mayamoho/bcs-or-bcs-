"use client";
// Finished exams of all learners.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AdminAttempt, Result } from "@/lib/types";
import { ResultView } from "../result-view";
import { cx, Load } from "../ui";
import { Listing, moment, PageHead, SearchBox } from "./parts";

/** Short names for the table. */
const modes = { full_mock: "Full mock", quick_run: "Quick run", daily_practice: "Practice", past_bcs: "Past BCS", model_test: "Model test", custom: "Own quiz", challenge: "Challenge", vault_retry: "Vault retry" };

/** A list of results that can be searched. */
export function Results() {
  const [search, setSearch] = useState("");
  return (
    <>
      <PageHead title="Exam results" />
      <div className="mb-4 flex">
        <SearchBox label="Search learner by name or email" onSearch={setSearch} />
      </div>
      <Listing<AdminAttempt>
        path="/admin/attempts"
        filter={search && `q=${encodeURIComponent(search)}`}
        empty="No finished exam matches."
        head={["Learner", "Exam", "Score", "Result", "Finished", ""]}
        row={(a) => (
          <tr key={a.id}>
            <td className="min-w-48">
              {a.user_name}
              <span className="block text-sm text-soft">{a.user_email}</span>
            </td>
            <td className="whitespace-nowrap">{modes[a.mode]}</td>
            <td className="whitespace-nowrap tabular-nums">
              <b>{a.score}</b> / {a.full_marks}
            </td>
            <td className={cx("whitespace-nowrap", a.passed ? "text-good" : "text-bad")}>
              {Math.round(a.percentage)}%, {a.passed ? "passed" : "not passed"}
            </td>
            <td className="whitespace-nowrap">
              {moment(a.submitted_at)}
              {/* ended by the clock, not by the learner */}
              {a.status === "auto_submitted" && <span className="block text-sm text-soft">time ran out</span>}
            </td>
            <td>
              <Link href={`/admin/results/${a.id}`} className="font-medium text-link underline underline-offset-4">
                Open
              </Link>
            </td>
          </tr>
        )}
      />
    </>
  );
}

/** One result with all answers, as the learner sees it. */
export function OneResult({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["admin", "result", id], queryFn: () => api<Result>(`/admin/attempts/${id}`) });
  return (
    <>
      <Link href="/admin/results" className="mb-3 inline-flex min-h-11 items-center text-link underline underline-offset-4">
        All results
      </Link>
      <Load query={query}>{(result) => <ResultView result={result} forAdmin />}</Load>
    </>
  );
}
