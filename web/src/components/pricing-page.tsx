"use client";
import { useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useExamRules, useQuickRules } from "@/lib/session";
import type { ExamConfig, Plan } from "@/lib/types";
import { toneAt, toneClass } from "./blocks";
import { PublicHeader } from "./shell";
import { cx, LinkButton, Load } from "./ui";

/** What a plan includes: everything, nothing, or a number each day. */
type Share = number | "all" | "none";
/** The limit of an exam: null means unlimited, 0 means that the plan does not have it. */
const share = (limit: number | null): Share => (limit === null ? "all" : limit || "none");

/** All plans and what they include. No login is needed. */
export function PricingPage() {
  const { t, n, mode } = useText();
  const rules = useExamRules().data ?? [];
  const quick = useQuickRules().data;
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<Plan[]>("/plans"), staleTime: 5 * 60_000 });
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-16">
        <h1>{t("pricingTitle")}</h1>
        <p className="mt-2 text-soft">{t("pricingIntro")}</p>
        {/* one card per plan */}
        <Load query={plans}>
          {(list) => (
            <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((p, i) => (
                <li key={p.code} className="box overflow-hidden">
                  <div className={cx("flex h-full flex-col p-5", p.is_highlighted ? "on-deep bg-deep text-ink" : toneClass(toneAt(i + 1)))}>
                    <h2>{p.name}</h2>
                    <p className="mt-2 font-head text-5xl leading-tight font-extrabold">৳{n(p.price_bdt)}</p>
                    <p>{t("days", { n: p.duration_days })}</p>
                    {/* price per day, at least 1 taka */}
                    <p className="text-sm">{t("perDay", { n: Math.max(1, Math.round(p.price_bdt / p.duration_days)) })}</p>
                    <p className="mt-2 mb-4 font-semibold sm:min-h-6">{p.is_highlighted && t("popular")}</p>
                    <LinkButton href={`/checkout?plan=${p.code}`} kind={p.is_highlighted ? "main" : "quiet"} className="mt-auto">
                      {t("choose")}
                    </LinkButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Load>
        {/* Free and Pro side by side */}
        <div className="box mt-12 overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-3 border-edge font-head text-xl">
                <td />
                <th scope="col" className="w-[26%] px-3 py-2">
                  {t("freeCol")}
                </th>
                <th scope="col" className="w-[26%] bg-deep px-3 py-2 text-white">
                  {t("proCol")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-line">
              {/* the exams with the limits that the admin has set and the API checks */}
              {rules.filter((c) => c.mode !== "vault_retry").map((c: ExamConfig) => (
                <Row key={c.mode} label={mode(c.mode)} free={share(c.free_daily_limit)} pro={share(c.pro_daily_limit)} exam />
              ))}
              {quick && <Row label={t("c_cards")} free={share(quick.cards_free_daily)} pro="all" exam />}
              {quick && <Row label={t("c_rounds")} free={share(quick.rounds_free_daily)} pro="all" exam />}
              <Row label={t("c_read")} free="all" pro="all" />
              <Row label={t("c_basic")} free="all" pro="all" />
              <Row label={t("c_fun")} free="all" pro="all" />
              <Row label={t("c_vault")} free="none" pro="all" />
              <Row label={t("c_deep")} free="none" pro="all" />
              <Row label={t("c_ai")} free="none" pro="all" />
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}

/** One line of the comparison. */
function Row({ label, free, pro, exam }: { label: string; free: Share; pro: Share; exam?: boolean }) {
  return (
    <tr>
      <th scope="row" className="px-3 py-3 font-medium sm:px-4">
        {label}
      </th>
      <Cell value={free} exam={exam} />
      <Cell value={pro} exam={exam} />
    </tr>
  );
}

/** A tick, a cross, or a number. Exams say "unlimited" in words. */
function Cell({ value, exam }: { value: Share; exam?: boolean }) {
  const { t } = useText();
  const word = typeof value === "number" ? t("perDayN", { n: value }) : value === "none" ? t("no") : t(exam ? "unlimited" : "yes");
  const inWords = exam && value !== "none";
  const Icon = value === "none" ? X : Check;
  return (
    <td className="px-3 py-3 font-semibold">
      {!inWords && (
        <span aria-hidden className={cx("inline-flex size-7 items-center justify-center rounded border-2 border-edge", value === "none" ? "bg-line" : "bg-hit text-black")}>
          <Icon className="size-4" strokeWidth={4} />
        </span>
      )}
      <span className={inWords ? undefined : "sr-only"}>{word}</span>
    </td>
  );
}
