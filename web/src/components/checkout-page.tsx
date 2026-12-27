"use client";
// Simulated checkout: choose, "pay", done. It never asks for payment details.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useSubscription } from "@/lib/session";
import type { Payment, Plan, Quote } from "@/lib/types";
import { Bubble, Button, cx, Field, fieldError, FormError, LinkButton, Load } from "./ui";

const methods = [["bkash", "bKash"], ["nagad", "Nagad"], ["card", "Card"]] as const;

/** A new key for every order. Sending the same order twice then creates one payment. */
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

export function CheckoutPage({ planCode }: { planCode: string }) {
  const { t } = useText();
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<Plan[]>("/plans"), staleTime: 5 * 60_000 });
  const [payment, setPayment] = useState<Payment | null>(null);
  return (
    <div className="max-w-md">
      <p className="mb-5 rounded-lg bg-sheet px-4 py-3 text-sm">{t("testNote")}</p>
      {payment ? (
        <PayStep payment={payment} onChange={setPayment} />
      ) : (
        <Load query={plans}>
          {(list) => {
            const plan = list.find((p) => p.code === planCode) ?? list.find((p) => p.is_highlighted) ?? list[0];
            return <OrderStep plan={plan} onOrder={setPayment} />;
          }}
        </Load>
      )}
    </div>
  );
}

/** Step 1: payment method, partner code and the final price from the server. */
function OrderStep({ plan, onOrder }: { plan: Plan; onOrder: (p: Payment) => void }) {
  const { t, n } = useText();
  const [method, setMethod] = useState<string>("bkash");
  const [typed, setTyped] = useState(""); // what is in the box
  const [code, setCode] = useState(""); // what was applied
  const [key, setKey] = useState(newKey);
  const quote = useQuery({
    queryKey: ["quote", plan.code, code],
    queryFn: () => api<Quote>("/checkout/preview", "POST", { plan_code: plan.code, coupon_code: code }),
    placeholderData: keepPreviousData, // the old price stays visible while the new one loads
  });
  const order = useMutation({
    mutationFn: () => api<Payment>("/checkout", "POST", { plan_code: plan.code, method, coupon_code: code, idempotency_key: key }),
    onSuccess: onOrder,
  });
  const price = quote.data ?? { list_price_bdt: plan.price_bdt, discount_bdt: 0, amount_bdt: plan.price_bdt };
  return (
    <div className="grid gap-6">
      <div>
        <h1>{t("checkout")}</h1>
        <p className="mt-1 text-lg">
          {plan.name}, {t("days", { n: plan.duration_days })}
        </p>
      </div>
      <fieldset>
        <legend className="mb-2 font-medium">{t("method")}</legend>
        <div className="grid gap-2">
          {methods.map(([value, name]) => (
            <label key={value} className={cx("flex min-h-13 cursor-pointer items-center gap-3 rounded-full border px-3 has-focus-visible:outline-3 has-focus-visible:outline-print", method === value ? "border-ink bg-ink/5 font-semibold" : "border-line")}>
              <input
                type="radio"
                name="method"
                className="sr-only"
                checked={method === value}
                onChange={() => {
                  setMethod(value);
                  setKey(newKey()); // a changed order is a new order
                }}
              />
              <Bubble tone={method === value ? "ink" : "empty"} size="size-7" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <form
        className="flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setCode(typed.trim());
          setKey(newKey());
        }}
      >
        <div className="flex-1">
          <Field label={t("code")} value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" error={fieldError(quote.error, "coupon_code")} />
        </div>
        <Button type="submit" kind="quiet" className="mt-7" busy={quote.isFetching && !!code}>
          {t("apply")}
        </Button>
      </form>
      <dl className="grid gap-1 border-t border-line pt-4 tabular-nums">
        <Line label={t("listPrice")} value={`৳${n(price.list_price_bdt)}`} />
        {price.discount_bdt > 0 && <Line label={t("discount")} value={`−৳${n(price.discount_bdt)}`} />}
        <Line label={t("total")} value={`৳${n(price.amount_bdt)}`} strong />
      </dl>
      <FormError error={order.error} />
      <Button busy={order.isPending} disabled={!!quote.error} onClick={() => order.mutate()}>
        {t("toPay")}
      </Button>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("flex justify-between", strong && "text-xl font-bold")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Step 2: stands in for the page of the payment provider. Step 3 shows what happened. */
function PayStep({ payment, onChange }: { payment: Payment; onChange: (p: Payment | null) => void }) {
  const { t, n, date } = useText();
  const cache = useQueryClient();
  const status = useSubscription();
  const finish = useMutation({
    mutationFn: (outcome: string) => api<Payment>(`/checkout/${payment.id}/complete`, "POST", { outcome }),
    onSuccess: async (p) => {
      await cache.invalidateQueries(); // limits and locks change at once
      onChange(p);
    },
  });
  if (payment.status === "succeeded")
    return (
      <div role="status" className="grid gap-4">
        <h1>{t("okTitle")}</h1>
        <p>{status.data?.pro_until && t("okText", { d: date(status.data.pro_until) })}</p>
        <LinkButton href="/home">{t("startMock")}</LinkButton>
      </div>
    );
  if (payment.status !== "pending")
    return (
      <div role="status" className="grid gap-4">
        <h1>{t("failTitle")}</h1>
        <p>{t("failText")}</p>
        <Button onClick={() => onChange(null)}>{t("retry")}</Button>
      </div>
    );
  return (
    <div className="grid gap-4">
      <h1>{t("payTitle")}</h1>
      <p>{t("payPick")}</p>
      <Button busy={finish.isPending} onClick={() => finish.mutate("succeeded")}>
        {t("pay", { n: n(payment.amount_bdt) })}
      </Button>
      <Button kind="quiet" disabled={finish.isPending} onClick={() => finish.mutate("failed")}>
        {t("payFail")}
      </Button>
      <Button kind="quiet" disabled={finish.isPending} onClick={() => finish.mutate("cancelled")}>
        {t("payCancel")}
      </Button>
      <FormError error={finish.error} />
    </div>
  );
}
