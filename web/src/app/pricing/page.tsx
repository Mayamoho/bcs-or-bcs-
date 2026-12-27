// Address /pricing. The page itself is in components/pricing-page.tsx.
import type { Metadata } from "next";
import { PricingPage } from "@/components/pricing-page";

export const metadata: Metadata = { title: "Plans" };

export default function Page() {
  return <PricingPage />;
}
