// The rules of an own quiz. The API checks all of them again.
import type { StartBody } from "@/components/start";

/** Where the questions come from. The last two are part of Pro, because they retry the vault. */
export const sources = ["all", "past", "new", "mistakes", "saved"] as const;
export type Source = (typeof sources)[number];
export const fromVault = (s: Source) => s === "mistakes" || s === "saved";

/** Seconds for one question. The real exam gives 36: two hours for 200 questions. */
export const paces = { fast: 20, exam: 36, calm: 60 };
/** Include a smaller or non-standard Free limit set by the admin. */
export function quizSizes(limit: number) {
  const choices = [10, 20, 30, 50, 100];
  if (limit >= 5 && limit < 100 && !choices.includes(limit)) choices.push(limit);
  return choices.sort((a, b) => a - b);
}

/** The API never gives less than a minute. */
export const minutesOf = (count: number, seconds: number) => Math.max(1, Math.round((count * seconds) / 60));

/** What the API needs to know. No subjects means all of them. */
export function quizBody(from: Source, subjects: number[], count: number, seconds: number): StartBody {
  return {
    mode: fromVault(from) ? "vault_retry" : "custom",
    ...(from === "saved" && { set: "saved" as const }),
    ...((from === "past" || from === "new") && { from }),
    ...(subjects.length > 0 && { subject_ids: subjects }),
    count,
    seconds_each: seconds,
  };
}
