// Address /streak. The page itself is in components/streak-page.tsx.
import type { Metadata } from "next";
import { StreakPage } from "@/components/streak-page";

export const metadata: Metadata = { title: "Streak" };

export default function Page() {
  return <StreakPage />;
}
