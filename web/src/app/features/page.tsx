// Address /features. The page itself is in components/features-page.tsx.
import type { Metadata } from "next";
import { FeaturesPage } from "@/components/features-page";

export const metadata: Metadata = { title: "ফিচার" };

export default function Page() {
  return <FeaturesPage />;
}
