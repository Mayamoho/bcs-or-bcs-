"use client";
// Starts an exam from anywhere: a kind of exam, a subject, a topic or a set of the vault.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import type { VaultSet } from "@/lib/types";
import { Button, FormError } from "./ui";

export type StartBody = { mode: string; subject_id?: number; topic_id?: number; set?: VaultSet; bcs_no?: number; all?: boolean; subject_ids?: number[]; count?: number; seconds_each?: number; from?: "past" | "new" };

/** Starts an exam and opens it. If one of this kind is running already, the API returns that one. */
export function useStart() {
  const router = useRouter();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: StartBody) => api<{ id: string }>("/attempts", "POST", body),
    onSuccess: ({ id }) => {
      router.push(`/exam/${id}`);
      void cache.invalidateQueries({ queryKey: ["exams"] }); // whoever comes back finds "Continue exam"
    },
  });
}

/** A button that starts an exam and shows the reason when that is not possible. */
export function StartButton({ body, kind, children }: { body: StartBody; kind?: "main" | "quiet" | "danger"; children: ReactNode }) {
  const start = useStart();
  return (
    <span className="inline-grid justify-items-start gap-2 justify-self-start">
      <Button kind={kind} busy={start.isPending} onClick={() => start.mutate(body)}>
        {children}
      </Button>
      <FormError error={start.error} />
    </span>
  );
}
