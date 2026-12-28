"use client";
// Simulated checkout: choose, "pay", done. It never asks for payment details.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useStay } from "@/lib/back";
import { useText } from "@/lib/i18n";
import { useSubscription } from "@/lib/session";
import type { Payment, Plan, Quote } from "@/lib/types";
import { Bubble, Button, cx, Field, fieldError, FormError, LinkButton, Load } from "./ui";

/** The methods a learner can choose. Nothing is really paid. */
const methods = [["bkash", "bKash"], ["nagad", "Nagad"], ["card", "Card"]] as const;

/** A new key for every order. Sending the same order twice then creates one payment. */
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/** Shows step 1 until there is a payment, then step 2. */
export function CheckoutPage({ planCode }: { planCode: string }) {
  const { t } = useText();
  // prices change rarely, so an answer may be up to five minutes old
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<Plan[]>("/plans"), staleTime: 5 * 60_000 });
  // null until the order is placed
  const [payment, setPayment] = useState<Payment | null>(null);
  return (
    <div className="max-w-md">
      {/* says clearly that this is a test payment */}
      <p className="mb-5 rounded-lg border-2 border-edge bg-marker-tint px-4 py-3 text-sm">{t("testNote")}</p>
      {payment ? (
        <PayStep payment={payment} onChange={setPayment} />
      ) : (
        <Load query={plans}>
          {(list) => {
            // the plan from the address, else the recommended one, else the first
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
  // stays the same when the button is pressed twice
  const [key, setKey] = useState(newKey);
  // asks the server for the price whenever the plan or the code changes
  const quote = useQuery({
    queryKey: ["quote", plan.code, code],
    queryFn: () => api<Quote>("/checkout/preview", "POST", { plan_code: plan.code, coupon_code: code }),
    placeholderData: keepPreviousData, // the old price stays visible while the new one loads
  });
  // creates the payment and goes on to step 2
  const order = useMutation({
    mutationFn: () => api<Payment>("/checkout", "POST", { plan_code: plan.code, method, coupon_code: code, idempotency_key: key }),
    onSuccess: onOrder,
  });
  // until the server has answered, the normal price of the plan is shown
  const price = quote.data ?? { list_price_bdt: plan.price_bdt, discount_bdt: 0, amount_bdt: plan.price_bdt };
  return (
    <div className="grid gap-6">
      <div>
        <h1>{t("checkout")}</h1>
        <p className="mt-1 text-lg">
          {plan.name}, {t("days", { n: plan.duration_days })}
        </p>
      </div>
      {/* Payment method. The real radio button is hidden, the bubble shows the choice. */}
      <fieldset>
        <legend className="mb-2 font-medium">{t("method")}</legend>
        <div className="grid gap-3">
          {methods.map(([value, name]) => (
            <label key={value} className={cx("flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border-3 border-edge px-3 has-focus-visible:outline-4 has-focus-visible:outline-ring", method === value ? "bg-marker-tint font-semibold shadow-[4px_4px_0_var(--edge)]" : "bg-card")}>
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
      {/* Partner code. The price changes only after "Apply". */}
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
      {/* list price, discount and total */}
      <dl className="grid gap-1 border-t-3 border-edge pt-4 tabular-nums">
        <Line label={t("listPrice")} value={`৳${n(price.list_price_bdt)}`} />
        {price.discount_bdt > 0 && <Line label={t("discount")} value={`−৳${n(price.discount_bdt)}`} />}
        <Line label={t("total")} value={`৳${n(price.amount_bdt)}`} strong />
      </dl>
      <FormError error={order.error} />
      {/* no order as long as the code has a problem */}
      <Button busy={order.isPending} disabled={!!quote.error} onClick={() => order.mutate()}>
        {t("toPay")}
      </Button>
    </div>
  );
}

/** One line of the bill. */
function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("flex justify-between", strong && "font-head text-2xl font-extrabold")}>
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
  // tells the API how the payment ended: succeeded, failed or cancelled
  const finish = useMutation({
    mutationFn: (outcome: string) => api<Payment>(`/checkout/${payment.id}/complete`, "POST", { outcome }),
    onSuccess: async (p) => {
      await cache.invalidateQueries(); // limits and locks change at once
      onChange(p);
    },
  });
  // Back on the payment page leads to the order and not out of the checkout.
  useStay(payment.status === "pending" && !finish.isPending, () => {
    void api(`/checkout/${payment.id}/complete`, "POST", { outcome: "cancelled" }).catch(() => {}); // this order is given up
    onChange(null);
  });
  // Step 3: paid. Shows until when Pro is active.
  if (payment.status === "succeeded")
    return (
      <div role="status" className="grid gap-4">
        <h1>{t("okTitle")}</h1>
        <p>{status.data?.pro_until && t("okText", { d: date(status.data.pro_until) })}</p>
        <LinkButton href="/home">{t("startMock")}</LinkButton>
      </div>
    );
  // Step 3: failed or cancelled. "Try again" starts a new order.
  if (payment.status !== "pending")
    return (
      <div role="status" className="grid gap-4">
        <h1>{t("failTitle")}</h1>
        <p>{t("failText")}</p>
        <Button onClick={() => onChange(null)}>{t("retry")}</Button>
      </div>
    );
  // Step 2: the three results a real payment page can have.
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
