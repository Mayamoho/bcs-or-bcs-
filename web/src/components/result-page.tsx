"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Result } from "@/lib/types";
import { ResultView } from "./result-view";
import { Load } from "./ui";

/** The learner's own result. */
export function ResultPage({ id }: { id: string }) {
  // loads the result by the ID in the address
  const query = useQuery({ queryKey: ["result", id], queryFn: () => api<Result>(`/attempts/${id}/result`) });
  return <Load query={query}>{(result) => <ResultView result={result} />}</Load>;
}
