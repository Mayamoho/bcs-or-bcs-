import type { Metadata } from "next";
import { ExamScreen } from "@/components/exam-screen";
import { RequireLogin } from "@/components/shell";

export const metadata: Metadata = { title: "Exam" };

export default async function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = await params;
  return (
    <RequireLogin>
      <ExamScreen key={id} id={id} />
    </RequireLogin>
  );
}
