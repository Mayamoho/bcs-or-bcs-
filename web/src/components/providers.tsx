"use client";
// React Query keeps the answers of the API in memory. useQuery loads data, useMutation sends
// a change, and invalidateQueries loads everything on the screen again after a change.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useText } from "@/lib/i18n";

/** Makes the data cache available to every page. */
export function Providers({ children }: { children: ReactNode }) {
  // one cache for the whole visit
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000, // going back to a page does not load it again at once
            retry: (count, error) => error instanceof ApiError && error.status === 0 && count < 10, // only when the server is asleep or the phone is offline
            retryDelay: (count) => Math.min(1000 * 2 ** count, 8000),
          },
        },
      }),
  );
  const { lang } = useText();
  useEffect(() => {
    document.documentElement.lang = lang; // tells screen readers which voice to use
  }, [lang]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
