"use client";
// Who is logged in, and shared data that several pages need.
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { forgetPlans } from "./plan";
import type { ModeStatus, Subject, SubscriptionStatus, User } from "./types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me"), staleTime: 5 * 60_000 });
export const useSubscription = () => useQuery({ queryKey: ["subscription"], queryFn: () => api<SubscriptionStatus>("/subscription") });
export const useExams = () => useQuery({ queryKey: ["exams"], queryFn: () => api<ModeStatus[]>("/exams") });
export const useSubjects = () => useQuery({ queryKey: ["subjects"], queryFn: () => api<Subject[]>("/subjects"), staleTime: 5 * 60_000 });

/** Ends the session. A full page load also clears everything kept in memory. */
export async function logout() {
  await api("/auth/logout", "POST").catch(() => {}); // the page changes even without a connection
  forgetPlans();
  window.location.replace(new URL("/", window.location.href)); // not the router: memory must be empty
}

/** The page to open after login. Only addresses of this site are allowed. */
export function safeNext(search: string, fallback = "/home"): string {
  const next = new URLSearchParams(search).get("next") ?? "";
  return /^\/(?![/\\])/.test(next) ? next : fallback; // "//evil.com" and "/\evil.com" leave this site
}
