// Address /play/rapid. The page itself is in components/rapid-page.tsx.
import type { Metadata } from "next";
import { RapidPage } from "@/components/rapid-page";

export const metadata: Metadata = { title: "60-second round" };

export default function Page() {
  return <RapidPage />;
}
