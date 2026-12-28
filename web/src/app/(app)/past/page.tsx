// Address /past. The page itself is in components/past-page.tsx.
import type { Metadata } from "next";
import { PastPage } from "@/components/past-page";

export const metadata: Metadata = { title: "Past BCS questions" };

export default function Page() {
  return <PastPage />;
}
