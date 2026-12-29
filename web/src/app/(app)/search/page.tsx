// Address /search. The page itself is in components/search-page.tsx.
import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchPage } from "@/components/search-page";

export const metadata: Metadata = { title: "Search" };

export default function Page() {
  return (
    // the search stands in the address, which is known only in the browser
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
