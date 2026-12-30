// One small client for the API. Every request of the app goes through here.
import { inBangla } from "./errors";
import { language } from "./i18n";

/** An error the screen can show. `code` is stable, `message` is for people. */
export class ApiError extends Error {
  constructor(
    public status: number, // 0 means the server could not be reached
    public code: string,
    message: string,
    public fields: Record<string, string> = {}, // problem per form field
  ) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null; // shared, so ten failed requests refresh once

/** Asks for new session cookies. Returns false when the login has really ended. */
function refresh(): Promise<boolean> {
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST" })
    .then(async (r) => {
      await r.text(); // an unread answer would keep the connection busy
      return r.ok;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Sends one request and returns the decoded JSON, or throws an ApiError. */
export async function api<T>(path: string, method = "GET", body?: unknown, retry = true): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": typeof body === "string" ? "text/csv" : "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body), // plain text is a CSV file
    });
  } catch {
    throw new ApiError(0, "OFFLINE", "No connection. Check your internet and try again.");
  }
  // The access cookie lasts 15 minutes. Renew it once and repeat the request.
  if (res.status === 401 && retry && !path.startsWith("/auth/") && (await refresh())) {
    return api<T>(path, method, body, false);
  }
  const data = await res.json().catch(() => null); // a proxy error page is not JSON
  if (!res.ok) {
    const e = data?.error;
    if (!e) throw new ApiError(res.status >= 500 ? 0 : res.status, "OFFLINE", "The server is not answering. Please try again in a moment.");
    throw new ApiError(res.status, e.code, e.message, e.fields);
  }
  return data as T;
}

/** The message in the language of the learner. */
export const translate = (message: string) => (language() === "bn" ? inBangla(message) : message);

/** Turns anything that was thrown into a message. */
export const messageOf = (e: unknown) => translate(e instanceof Error ? e.message : "Something went wrong. Please try again.");
