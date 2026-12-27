// Address /progress. The page itself is in components/progress-page.tsx.
import type { Metadata } from "next";
import { ProgressPage } from "@/components/progress-page";

export const metadata: Metadata = { title: "Progress" };

export default function Page() {
  return <ProgressPage />;
}
