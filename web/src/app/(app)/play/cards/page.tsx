// Address /play/cards. The page itself is in components/cards-page.tsx.
import type { Metadata } from "next";
import { Suspense } from "react";
import { CardsPage } from "@/components/cards-page";

export const metadata: Metadata = { title: "Flashcards" };

export default function Page() {
  return (
    // which cards are shown depends on the address, which is known only in the browser
    <Suspense>
      <CardsPage />
    </Suspense>
  );
}
