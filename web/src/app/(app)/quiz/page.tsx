// Address /quiz. The page itself is in components/quiz-page.tsx.
import type { Metadata } from "next";
import { QuizPage } from "@/components/quiz-page";

export const metadata: Metadata = { title: "Custom Quiz" };

export default function Page() {
  return <QuizPage />;
}
