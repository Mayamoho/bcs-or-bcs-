"use client";
import { useState } from "react";
import type { AdminSubscription } from "@/lib/types";
import { day, Listing, PageHead, taka } from "./parts";

const state = (s: AdminSubscription, now: number) => (s.revoked_at ? "Ended by an admin" : Date.parse(s.ends_at) < now ? "Expired" : Date.parse(s.starts_at) > now ? "Starts later" : "Active");

export function Subscriptions() {
  const [now] = useState(() => Date.now());
  return (
    <>
      <PageHead title="Subscriptions" />
      <Listing<AdminSubscription>
        path="/admin/subscriptions"
        empty="Nobody has bought Pro yet."
        head={["User", "Plan", "Start", "Expiry", "Paid", "Status"]}
        row={(s) => (
          <tr key={s.id}>
            <td className="min-w-48">
              {s.user_name}
              <span className="block text-sm text-soft">{s.user_email}</span>
            </td>
            <td className="whitespace-nowrap">{s.plan_name}</td>
            <td className="whitespace-nowrap">{day(s.starts_at)}</td>
            <td className="whitespace-nowrap">{day(s.ends_at)}</td>
            <td className="tabular-nums">{s.amount_bdt === null ? "Given by staff" : taka(s.amount_bdt)}</td>
            <td className="whitespace-nowrap">{state(s, now)}</td>
          </tr>
        )}
      />
    </>
  );
}
