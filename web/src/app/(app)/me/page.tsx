// Address /me. The page itself is in components/me-page.tsx.
import type { Metadata } from "next";
import { MePage } from "@/components/me-page";

export const metadata: Metadata = { title: "Me" };

export default function Page() {
  return <MePage />;
}
