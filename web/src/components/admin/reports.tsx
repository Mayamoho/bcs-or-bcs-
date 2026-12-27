"use client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AdminQuestion, Report } from "@/lib/types";
import { FormError, Tabs } from "../ui";
import { Listing, moment, PageHead, RowButton, useSave } from "./parts";
import { QuestionForm } from "./questions";

/** Names of the problems for staff. */
const reasons = { wrong_answer: "Wrong answer", typo: "Spelling", outdated: "Out of date", unclear: "Unclear" };

/** Problems that learners found. Edit the question first, then mark the report as fixed. */
export function Reports() {
  // which of the three lists is open
  const [status, setStatus] = useState<"open" | "resolved" | "rejected">("open");
  // loads the whole question for the edit window
  const load = useMutation({ mutationFn: (id: number) => api<AdminQuestion>(`/admin/questions/${id}`) });
  const save = useSave();
  // closes a report: fixed, or not a problem
  const decide = (id: number, status: string) => save.mutate({ path: `/admin/reports/${id}`, method: "PATCH", body: { status } });
  return (
    <>
      <PageHead title="Problem reports">
        <Tabs label="Status" value={status} onChange={setStatus} options={[["open", "Open"], ["resolved", "Fixed"], ["rejected", "Not a problem"]]} />
      </PageHead>
      <FormError error={load.error ?? save.error} />
      <Listing<Report>
        path="/admin/reports"
        filter={`status=${status}`}
        empty="No reports here."
        head={["Question", "Problem", "Note", "Sent", ""]}
        row={(r) => (
          <tr key={r.id}>
            <td className="min-w-60">{r.body}</td>
            <td className="whitespace-nowrap">{reasons[r.reason]}</td>
            <td className="min-w-40">{r.note}</td>
            <td className="whitespace-nowrap">{moment(r.created_at)}</td>
            <td className="whitespace-nowrap">
              <RowButton onClick={() => load.mutate(r.question_id)}>Edit question</RowButton>
              {status === "open" && (
                <>
                  <RowButton onClick={() => decide(r.id, "resolved")}>Fixed</RowButton>
                  <RowButton onClick={() => decide(r.id, "rejected")}>Not a problem</RowButton>
                </>
              )}
            </td>
          </tr>
        )}
      />
      {/* edit the question without leaving the list */}
      {load.data && <QuestionForm question={load.data} onClose={() => load.reset()} />}
    </>
  );
}
