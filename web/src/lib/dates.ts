// Dates for the whole app. The server counts days in Dhaka (daily limits, charts), so
// the pages show Dhaka dates too, even if the phone or computer is set to another zone.
const timeZone = "Asia/Dhaka";

/** "27 Dec 2026". Takes a moment or a plain date such as "2026-12-27". */
export const day = (iso: string | null, locale = "en-GB") =>
  iso ? new Date(iso).toLocaleDateString(locale, { timeZone, day: "numeric", month: "short", year: "numeric" }) : "Never";

/** "27 Dec, 22:08" */
export const moment = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** "2026-12-27", the form that <input type="date"> needs. */
export const inputDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone });

/** The last second of a day in Dhaka (+06:00), as a moment for the server. */
export const endOfDay = (date: string) => new Date(`${date}T23:59:59+06:00`).toISOString();
