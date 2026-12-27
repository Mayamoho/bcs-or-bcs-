// Address /result/ID. The page itself is in components/result-page.tsx.
import type { Metadata } from "next";
import { ResultPage } from "@/components/result-page";

export const metadata: Metadata = { title: "Result" };

export default async function Page({ params }: PageProps<"/result/[id]">) {
  const { id } = await params;
  return <ResultPage id={id} />;
}
