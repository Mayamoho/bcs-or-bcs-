import type { Metadata } from "next";
import { MePage } from "@/components/me-page";

export const metadata: Metadata = { title: "Me" };

export default function Page() {
  return <MePage />;
}
