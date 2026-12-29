// Address /leaderboard. The page itself is in components/board-page.tsx.
import type { Metadata } from "next";
import { BoardPage } from "@/components/board-page";

export const metadata: Metadata = { title: "Leaderboard" };

export default function Page() {
  return <BoardPage />;
}
