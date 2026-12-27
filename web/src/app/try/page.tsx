// Address /try. The page itself is in components/mini-exam.tsx. No login is needed.
import type { Metadata } from "next";
import { MiniExam } from "@/components/mini-exam";

export const metadata: Metadata = { title: "Mini exam", description: "Ten BCS preliminary questions, five minutes, real negative marking. No account needed." };

export default function Page() {
  return <MiniExam />;
}
