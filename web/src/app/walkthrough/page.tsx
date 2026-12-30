// Address /walkthrough. The page itself is in components/walkthrough.tsx.
import type { Metadata } from "next";
import { WalkthroughPage } from "@/components/walkthrough";

export const metadata: Metadata = { title: "অ্যাপের ভিডিও গাইড" };

export default function Page() {
  return <WalkthroughPage />;
}
