// Address /challenge. The page itself is in components/challenge-page.tsx.
import type { Metadata } from "next";
import { ChallengePage } from "@/components/challenge-page";

export const metadata: Metadata = { title: "Challenge" };

export default function Page() {
  return <ChallengePage />;
}
