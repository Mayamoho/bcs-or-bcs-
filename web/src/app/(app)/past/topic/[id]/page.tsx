// Address /past/topic/ID: one topic in all past exams. The page itself is in components/past-set.tsx.
import type { Metadata } from "next";
import { PastSet } from "@/components/past-set";

export const metadata: Metadata = { title: "Past BCS topic" };

export default async function Page({ params }: PageProps<"/past/topic/[id]">) {
  const { id } = await params;
  return <PastSet topicId={Number(id)} />;
}
