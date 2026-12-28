// Address /play/match. The page itself is in components/match-page.tsx.
import type { Metadata } from "next";
import { MatchPage } from "@/components/match-page";

export const metadata: Metadata = { title: "Match the pairs" };

export default function Page() {
  return <MatchPage />;
}
