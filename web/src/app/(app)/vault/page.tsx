// Address /vault. The page itself is in components/vault-page.tsx.
import type { Metadata } from "next";
import { VaultPage } from "@/components/vault-page";

export const metadata: Metadata = { title: "Mistake Vault" };

export default function Page() {
  return <VaultPage />;
}
