// Address /vault. The page itself is in components/vault-page.tsx.
import type { Metadata } from "next";
import { Suspense } from "react";
import { VaultPage } from "@/components/vault-page";

export const metadata: Metadata = { title: "Mistake Vault" };

export default function Page() {
  return (
    // the part of the vault that is open depends on the address, which is known only in the browser
    <Suspense>
      <VaultPage />
    </Suspense>
  );
}
