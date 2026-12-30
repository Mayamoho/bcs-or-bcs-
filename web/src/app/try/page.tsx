// Address /try. The page itself is in components/mini-exam.tsx. No login is needed.
import type { Metadata } from "next";
import { MiniExam } from "@/components/mini-exam";

export const metadata: Metadata = { title: "Free demo exam", description: "Take a BCS preliminary exam with 10 questions in 5 minutes. No account needed." };

export default function Page() {
  return <MiniExam />;
}
