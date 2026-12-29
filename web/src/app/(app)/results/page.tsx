// Address /results. The page itself is in components/results-page.tsx.
import type { Metadata } from "next";
import { ResultsPage } from "@/components/results-page";

export const metadata: Metadata = { title: "All results" };

export default function Page() {
  return <ResultsPage />;
}
