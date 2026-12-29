// Address /past/46: the questions of one exam. The page itself is in components/past-set.tsx.
import type { Metadata } from "next";
import { PastSet } from "@/components/past-set";

export const metadata: Metadata = { title: "Past BCS exam" };

export default async function Page({ params }: PageProps<"/past/[no]">) {
  const { no } = await params;
  return <PastSet bcs={Number(no)} />;
}
