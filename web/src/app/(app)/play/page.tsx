// Address /play. The page itself is in components/play-page.tsx.
import type { Metadata } from "next";
import { PlayPage } from "@/components/play-page";

export const metadata: Metadata = { title: "Quick practice" };

export default function Page() {
  return <PlayPage />;
}
