"use client";
// Prices of the Pro plans, and codes for partners.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { endOfDay, inputDay } from "@/lib/dates";
import type { Coupon, Plan } from "@/lib/types";
import { Button, Dialog, Field, fieldError, FormError, Load } from "../ui";
import { day, FormButtons, orNull, PageHead, readForm, RowButton, Table, taka, useSave } from "./parts";

/** The page with both tables. */
export function Offers() {
  const plans = useQuery({ queryKey: ["admin", "plans"], queryFn: () => api<Plan[]>("/admin/plans") });
  const coupons = useQuery({ queryKey: ["admin", "coupons"], queryFn: () => api<Coupon[] | null>("/admin/coupons") });
  // the plan and the code whose windows are open
  const [plan, setPlan] = useState<Plan | null>(null);
  const [coupon, setCoupon] = useState<Coupon | "new" | null>(null);
  return (
    <>
      <PageHead title="Plans" />
      <Load query={plans}>
        {(list) => (
          <Table head={["Plan", "Price", "Days", "On sale", "Highlighted", ""]}>
            {list.map((p) => (
              <tr key={p.code}>
                <td className="min-w-36 font-medium">{p.name}</td>
                <td className="tabular-nums">{taka(p.price_bdt)}</td>
                <td className="tabular-nums">{p.duration_days}</td>
                <td>{p.is_active ? "Yes" : "No"}</td>
                <td>{p.is_highlighted ? "Yes" : "No"}</td>
                <td>
                  <RowButton onClick={() => setPlan(p)}>Edit</RowButton>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Load>
      <div className="mt-10 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>Partner codes</h2>
          <p className="max-w-prose text-soft">A coaching centre or page shares its code. Learners pay less, and the partner earns a share of each sale.</p>
        </div>
        <Button onClick={() => setCoupon("new")}>Add code</Button>
      </div>
      <Load query={coupons}>
        {(list) =>
          list?.length ? (
            <Table head={["Code", "Partner", "Discount", "Partner share", "Used", "Expires", "Active", ""]}>
              {list.map((c) => (
                <tr key={c.code}>
                  <td className="font-semibold">{c.code}</td>
                  <td className="min-w-36">{c.partner_name}</td>
                  <td>{c.percent_off}%</td>
                  <td>{c.commission_percent}%</td>
                  <td className="whitespace-nowrap tabular-nums">
                    {c.redeemed_count}
                    {c.max_redemptions !== null && ` of ${c.max_redemptions}`}
                  </td>
                  <td className="whitespace-nowrap">{day(c.expires_at)}</td>
                  <td>{c.is_active ? "Yes" : "No"}</td>
                  <td>
                    <RowButton onClick={() => setCoupon(c)}>Edit</RowButton>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <p className="text-soft">No codes yet.</p>
          )
        }
      </Load>
      {plan && <PlanForm plan={plan} onClose={() => setPlan(null)} />}
      {coupon && <CouponForm coupon={coupon === "new" ? undefined : coupon} onClose={() => setCoupon(null)} />}
    </>
  );
}

/** A checkbox with its label. */
function Check({ label, name, on }: { label: string; name: string; on: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-ink" />
      {label}
    </label>
  );
}

/** Changes a plan. Only new buyers get the new price. */
function PlanForm({ plan: p, onClose }: { plan: Plan; onClose: () => void }) {
  const save = useSave(onClose);
  return (
    <Dialog title={`Edit ${p.name}`} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          // a checkbox is part of the form only when it is ticked, so "in f" means yes
          save.mutate({ path: `/admin/plans/${p.code}`, body: { name: f.name, price_bdt: Number(f.price_bdt), duration_days: Number(f.duration_days), sort_order: p.sort_order, is_active: "active" in f, is_highlighted: "highlighted" in f } });
        }}
      >
        <Field label="Name" name="name" defaultValue={p.name} error={fieldError(save.error, "name")} />
        <Field label="Price in taka" name="price_bdt" type="number" min={0} defaultValue={p.price_bdt} error={fieldError(save.error, "price_bdt")} />
        <Field label="Days" name="duration_days" type="number" min={1} defaultValue={p.duration_days} error={fieldError(save.error, "duration_days")} hint="Subscriptions that were sold already do not change." />
        <Check label="On sale" name="active" on={p.is_active} />
        <Check label="Highlight on the price page" name="highlighted" on={p.is_highlighted} />
        <FormError error={save.error} />
        <FormButtons busy={save.isPending} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

/** Adds a partner code or changes one. */
function CouponForm({ coupon: c, onClose }: { coupon?: Coupon; onClose: () => void }) {
  const save = useSave(onClose);
  return (
    <Dialog title={c ? `Edit ${c.code}` : "Add partner code"} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          save.mutate({
            path: `/admin/coupons/${encodeURIComponent(c?.code ?? (f.code || "-"))}`, // "-" is not a valid code, so the API explains the problem
            body: {
              partner_name: f.partner_name,
              percent_off: Number(f.percent_off),
              commission_percent: Number(f.commission_percent),
              max_redemptions: orNull(f.max_redemptions),
              expires_at: f.expires_at ? endOfDay(f.expires_at) : null, // valid until the end of that day in Dhaka
              is_active: "active" in f,
            },
          });
        }}
      >
        {/* the code itself cannot be changed later */}
        {!c && <Field label="Code" name="code" autoCapitalize="characters" hint="3 to 24 letters and numbers, for example RAFI20" error={fieldError(save.error, "code")} />}
        <Field label="Partner" name="partner_name" defaultValue={c?.partner_name} error={fieldError(save.error, "partner_name")} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Discount in %" name="percent_off" type="number" min={1} max={90} defaultValue={c?.percent_off ?? 20} error={fieldError(save.error, "percent_off")} />
          <Field label="Partner share in %" name="commission_percent" type="number" min={0} max={50} defaultValue={c?.commission_percent ?? 15} error={fieldError(save.error, "commission_percent")} />
        </div>
        <Field label="How often it can be used" name="max_redemptions" type="number" min={1} defaultValue={c?.max_redemptions ?? ""} hint="Empty means no limit." error={fieldError(save.error, "max_redemptions")} />
        <Field label="Last day" name="expires_at" type="date" defaultValue={c?.expires_at ? inputDay(c.expires_at) : ""} hint="Empty means it never expires." error={fieldError(save.error, "expires_at")} />
        <Check label="Active" name="active" on={c?.is_active ?? true} />
        <FormError error={save.error} />
        <FormButtons busy={save.isPending} onCancel={onClose} />
      </form>
    </Dialog>
  );
}
