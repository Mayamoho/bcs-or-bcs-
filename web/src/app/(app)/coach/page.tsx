import type { Metadata } from "next";
import { CoachPage } from "@/components/coach-page";

export const metadata: Metadata = { title: "AI Coach" };

export default function Page() {
  return <CoachPage />;
}
