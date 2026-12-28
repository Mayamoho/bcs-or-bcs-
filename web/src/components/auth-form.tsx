"use client";
// Login and registration. Both ask for the same things, so they share one form.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { safeNext } from "@/lib/session";
import type { User } from "@/lib/types";
import { PublicHeader } from "./shell";
import { Button, Field, fieldError, FormError, Select } from "./ui";

export const bcsBatches = [50, 51, 52, 53, 54, 55]; // exams a learner can prepare for

/** One form for both pages. `mode` says which one it is. */
export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { t, n } = useText();
  const router = useRouter();
  const cache = useQueryClient();
  const isNew = mode === "register";
  const wanted = useSearchParams().toString(); // "next=/checkout", if somebody came from there
  // sends the form; the API answers with the user and sets the session cookies
  const send = useMutation({
    mutationFn: (form: Record<string, unknown>) => api<User>(`/auth/${mode}`, "POST", form),
    onSuccess: (user) => {
      cache.clear(); // nothing of another account may stay on the screen
      cache.setQueryData(["me"], user);
      // go to the page the person wanted, or to the start page of the role
      router.replace(safeNext(wanted, user.role === "learner" ? "/home" : "/admin"));
    },
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    send.mutate(isNew ? { ...f, target_bcs: Number(f.target_bcs) } : f);
  };
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-md px-4 pt-10 pb-16">
        <h1 className="mb-6">{t(isNew ? "joinTitle" : "welcomeBack")}</h1>
        {/* noValidate: the API checks the fields and names each problem in our own words */}
        <form onSubmit={submit} className="box grid gap-4 p-5" noValidate>
          {/* only new accounts need a name and a target BCS */}
          {isNew && <Field label={t("name")} name="name" autoComplete="name" required error={fieldError(send.error, "name")} />}
          <Field label={t("email")} name="email" type="email" autoComplete="email" inputMode="email" required error={fieldError(send.error, "email")} />
          <Field label={t("password")} name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} required hint={isNew ? t("pwRule") : undefined} error={fieldError(send.error, "password")} />
          {isNew && (
            <Select label={t("bcs")} name="target_bcs" defaultValue={52}>
              {bcsBatches.map((b) => (
                <option key={b} value={b}>
                  {n(b)}
                </option>
              ))}
            </Select>
          )}
          <FormError error={send.error} />
          <Button type="submit" busy={send.isPending}>
            {t(isNew ? "register" : "login")}
          </Button>
        </form>
        {/* The way to the other form. `replace`: Back leads out of both forms at once. */}
        <p className="mt-6">
          {t(isNew ? "haveAccount" : "noAccount")}{" "}
          <Link className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4" replace href={{ pathname: isNew ? "/login" : "/register", query: wanted }}>
            {t(isNew ? "login" : "register")}
          </Link>
        </p>
      </main>
    </>
  );
}
