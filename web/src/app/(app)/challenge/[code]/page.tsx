// Address /challenge/ABCD2345: the players and scores of one challenge. The page itself is in
// components/challenge-page.tsx.
import type { Metadata } from "next";
import { ChallengeBoardPage } from "@/components/challenge-page";

export const metadata: Metadata = { title: "Challenge" };

export default async function Page({ params }: PageProps<"/challenge/[code]">) {
  const { code } = await params;
  return <ChallengeBoardPage code={code} />;
}
