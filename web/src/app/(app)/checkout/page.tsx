// Address /checkout. The page itself is in components/checkout-page.tsx.
import type { Metadata } from "next";
import { CheckoutPage } from "@/components/checkout-page";

export const metadata: Metadata = { title: "Checkout" };

export default async function Page({ searchParams }: PageProps<"/checkout">) {
  const { plan } = await searchParams; // the plan chosen on the price page
  return <CheckoutPage planCode={typeof plan === "string" ? plan : ""} />;
}
