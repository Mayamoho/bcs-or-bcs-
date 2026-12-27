// Address /exam/ID. The page itself is in components/exam-screen.tsx.
import type { Metadata } from "next";
import { ExamScreen } from "@/components/exam-screen";
import { RequireLogin } from "@/components/shell";

export const metadata: Metadata = { title: "Exam" };

export default async function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = await params;
  return (
    // `key` starts from zero when another exam is opened
    <RequireLogin>
      <ExamScreen key={id} id={id} />
    </RequireLogin>
  );
}
