"use client";
// Who is logged in, and shared data that several pages need.
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { forgetPlans } from "./plan";
import type { CardSummary, Challenge, ExamConfig, ModeStatus, PastBank, QuickRules, Streak, Subject, SubscriptionStatus, User } from "./types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me"), staleTime: 5 * 60_000 });
export const useSubscription = () => useQuery({ queryKey: ["subscription"], queryFn: () => api<SubscriptionStatus>("/subscription") });
export const useExams = () => useQuery({ queryKey: ["exams"], queryFn: () => api<ModeStatus[]>("/exams") });
export const useSubjects = () => useQuery({ queryKey: ["subjects"], queryFn: () => api<Subject[]>("/subjects"), staleTime: 5 * 60_000 });

/** The commute run comes first everywhere, then the mock and the small sets. */
const order = ["quick_run", "full_mock", "daily_practice", "past_bcs", "custom", "challenge", "model_test", "vault_retry"];
const inOrder = (rules: ExamConfig[]) => [...rules].sort((a, b) => order.indexOf(a.mode) - order.indexOf(b.mode));

/** The rules and daily limits of all exams. No login is needed. */
export const useExamRules = () => useQuery({ queryKey: ["exam-rules"], queryFn: () => api<ExamConfig[]>("/exam-rules"), select: inOrder, staleTime: 5 * 60_000 });

/** Days in a row, the current week and the badges. */
export const useStreak = () => useQuery({ queryKey: ["streak"], queryFn: () => api<Streak>("/streak") });

/** Past questions by exam and by topic, with the progress of the learner. */
export const usePastBank = () => useQuery({ queryKey: ["question-bank"], queryFn: () => api<PastBank>("/question-bank") });

/** The newest challenges of the learner. */
export const useChallenges = () => useQuery({ queryKey: ["challenges"], queryFn: () => api<Challenge[]>("/challenges") });

/** Flashcards: how many are due, and what is left for today. */
export const useCards = () => useQuery({ queryKey: ["cards", "summary"], queryFn: () => api<CardSummary>("/cards/summary") });

/** After a flashcard or a quick game: the boxes, the rest for today and the streak have new numbers. */
export const refreshQuick = (cache: QueryClient) => Promise.all([cache.invalidateQueries({ queryKey: ["cards"] }), cache.invalidateQueries({ queryKey: ["streak"] })]);

/** The daily limits of flashcards and quick games on the Free plan. No login is needed. */
export const useQuickRules = () => useQuery({ queryKey: ["quick-rules"], queryFn: () => api<QuickRules>("/quick-rules"), staleTime: 5 * 60_000 });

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
