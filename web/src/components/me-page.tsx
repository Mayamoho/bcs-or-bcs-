"use client";
// The learner's account: profile, subscription, password.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { logout, useMe, useSubscription, useExams } from "@/lib/session";
import type { SubscriptionStatus, User } from "@/lib/types";
import { bcsBatches } from "./auth-form";
import { Button, Field, fieldError, FormError, LinkButton, Load, Select } from "./ui";

/** Reads a form into an object of texts. */
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

/** All parts of the account page. */
export function MePage() {
  const { t } = useText();
  const me = useMe();
  const plan = useSubscription();
  return (
    <div className="max-w-xl">
      <h1>{t("me")}</h1>
      <Load query={me}>
        {(user) => (
          <div className="mt-5 grid grid-cols-1 gap-10">
            {/* staff get a link to the admin app */}
            {user.role !== "learner" && (
              <LinkButton href="/admin" kind="quiet" className="justify-self-start">
                {t("admin")}
              </LinkButton>
            )}
            <section>
              <h2 className="mb-3">{t("subscription")}</h2>
              <Load query={plan}>{(p) => <Subscription status={p} />}</Load>
            </section>
            <Profile user={user} />
            <Password />
            <Button kind="quiet" onClick={logout}>
              {t("logout")}
            </Button>
          </div>
        )}
      </Load>
    </div>
  );
}

/** The current plan, all periods of Pro, and the payments. */
function Subscription({ status: s }: { status: SubscriptionStatus }) {
  const { t, n, date, mode } = useText();
  const exams = useExams();
  // failed and cancelled payments are left out
  const paid = s.payments.filter((p) => p.status === "succeeded");
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between box gap-3 p-4">
        <p className="font-semibold">{s.is_pro && s.pro_until ? t("proUntil", { d: date(s.pro_until) }) : t("freePlan")}</p>
        <LinkButton href="/pricing" kind={s.is_pro ? "quiet" : "main"}>
          {t(s.is_pro ? "extend" : "goPro")}
        </LinkButton>
      </div>
      <details className="box px-4">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold">{t("planAllowance")}</summary>
        <Load query={exams}>{(rules) => (
          <dl className="divide-y divide-line pb-3">
            {rules.map((rule) => (
              <div className="flex flex-wrap justify-between gap-2 py-2" key={rule.mode}>
                <dt>{mode(rule.mode)}</dt>
                <dd className="font-medium">{rule.pro_only ? t("proOnly") : rule.remaining_today === null ? t("unlimited") : t("leftToday", { n: rule.remaining_today })}</dd>
              </div>
            ))}
          </dl>
        )}</Load>
      </details>
      {/* start and end of each subscription */}
      {s.subscriptions.map((x) => (
        <p key={x.id} className="flex flex-wrap justify-between gap-x-4">
          <span className="font-medium">{x.plan_name}</span>
          <span className="text-soft">{t("period", { a: date(x.starts_at), b: date(x.ends_at) })}</span>
        </p>
      ))}
      {/* payments, closed until somebody opens the list */}
      {paid.length > 0 && (
        <details>
          <summary className="min-h-11 py-2 font-medium text-link">{t("payments")}</summary>
          {paid.map((p) => (
            <p key={p.id} className="flex justify-between gap-4 py-1 tabular-nums">
              <span>
                {date(p.created_at)}, {p.plan_name}
              </span>
              <span>৳{n(p.amount_bdt)}</span>
            </p>
          ))}
        </details>
      )}
    </div>
  );
}

/** Name and target BCS. The email address cannot be changed. */
function Profile({ user }: { user: User }) {
  const { t, n } = useText();
  const cache = useQueryClient();
  // saves the form and shows the new name everywhere at once
  const save = useMutation({
    mutationFn: (f: Record<string, string>) => api<User>("/me", "PATCH", { name: f.name, target_bcs: Number(f.target_bcs) }),
    onSuccess: (u) => cache.setQueryData(["me"], u),
  });
  return (
    <form onSubmit={(e) => save.mutate(values(e))} className="grid gap-4">
      <h2>{t("profile")}</h2>
      <Field label={t("name")} name="name" defaultValue={user.name} autoComplete="name" error={fieldError(save.error, "name")} />
      <Field label={t("email")} value={user.email} readOnly className="read-only:bg-sheet" />
      <Select label={t("bcs")} name="target_bcs" defaultValue={user.target_bcs}>
        {bcsBatches.map((b) => (
          <option key={b} value={b}>
            {n(b)}
          </option>
        ))}
      </Select>
      <FormError error={save.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" busy={save.isPending}>
          {t("save")}
        </Button>
        <span role="status" className="text-good">
          {save.isSuccess && t("saved")}
        </span>
      </div>
    </form>
  );
}

/** A new password needs the old one. The API then ends all other logins. */
function Password() {
  const { t } = useText();
  const save = useMutation({ mutationFn: (f: Record<string, string>) => api("/me/password", "POST", f) });
  return (
    <form
      onSubmit={(e) => {
        // keep the form, because it is emptied only after the server has agreed
        const form = e.currentTarget;
        save.mutate(values(e), { onSuccess: () => form.reset() });
      }}
      className="grid gap-4"
    >
      <h2>{t("changePw")}</h2>
      <Field label={t("currentPassword")} name="current_password" type="password" autoComplete="current-password" error={fieldError(save.error, "current_password")} />
      <Field label={t("newPassword")} name="new_password" type="password" autoComplete="new-password" hint={t("pwRule")} error={fieldError(save.error, "new_password")} />
      <FormError error={save.error} />
      <Button type="submit" kind="quiet" busy={save.isPending} className="justify-self-start">
        {t("changePw")}
      </Button>
      <p role="status" className="text-good empty:hidden">
        {save.isSuccess && t("pwChanged")}
      </p>
    </form>
  );
}
