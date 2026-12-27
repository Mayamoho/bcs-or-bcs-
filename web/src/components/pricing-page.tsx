"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import type { Plan } from "@/lib/types";
import { PublicHeader } from "./shell";
import { Bubble, cx, LinkButton, Load } from "./ui";

// What each plan includes. The limits themselves are set by the admin and checked by the API.
const compare = [["c_basic", "yes"], ["c_quick", "few"], ["c_mock", "no"], ["c_vault", "no"], ["c_deep", "no"], ["c_ai", "no"]] as const;

/** All plans and what they include. No login is needed. */
export function PricingPage() {
  const { t, n } = useText();
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<Plan[]>("/plans"), staleTime: 5 * 60_000 });
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-16">
        <h1>{t("pricingTitle")}</h1>
        <p className="mt-2 text-soft">{t("pricingIntro")}</p>
        {/* one card per plan */}
        <Load query={plans}>
          {(list) => (
            <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((p) => (
                <li key={p.code} className={cx("flex flex-col rounded-xl p-5", p.is_highlighted ? "border-2 border-ink bg-sheet" : "border border-line")}>
                  <h2>{p.name}</h2>
                  <p className="mt-2 text-4xl font-bold font-stretch-[85%]">৳{n(p.price_bdt)}</p>
                  <p>{t("days", { n: p.duration_days })}</p>
                  {/* price per day, at least 1 taka */}
                  <p className="text-sm text-soft">{t("perDay", { n: Math.max(1, Math.round(p.price_bdt / p.duration_days)) })}</p>
                  <p className="mt-2 mb-4 font-medium sm:min-h-6 text-print">{p.is_highlighted && t("popular")}</p>
                  <LinkButton href={`/checkout?plan=${p.code}`} kind={p.is_highlighted ? "main" : "quiet"} className="mt-auto">
                    {t("choose")}
                  </LinkButton>
                </li>
              ))}
            </ul>
          )}
        </Load>
        {/* Free and Pro side by side */}
        <table className="mt-12 w-full max-w-3xl text-left">
          <thead>
            <tr className="border-b-2 border-ink">
              <td />
              <th scope="col" className="w-[24%] py-2 pr-2">
                {t("freeCol")}
              </th>
              <th scope="col" className="w-[24%] py-2">
                {t("proCol")}
              </th>
            </tr>
          </thead>
          <tbody>
            {compare.map(([row, free]) => (
              <tr key={row} className="border-b border-line">
                <th scope="row" className="py-3 pr-3 font-normal">
                  {t(row)}
                </th>
                <Cell filled={free !== "no"} text={t(free)} hide={free !== "few"} />
                <Cell filled text={t(free === "few" ? "unlimited" : "yes")} hide={free !== "few"} />
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </>
  );
}

/** A filled or an empty bubble, with words where they say more. */
function Cell({ filled, text, hide }: { filled: boolean; text: string; hide: boolean }) {
  return (
    <td className="py-3 pr-2">
      <span className="flex items-center gap-2 leading-tight">
        <Bubble tone={filled ? "ink" : "empty"} size="size-5" />
        <span className={hide ? "sr-only" : "text-sm"}>{text}</span>
      </span>
    </td>
  );
}
