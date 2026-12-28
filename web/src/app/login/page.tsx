// Address /login. The form itself is in components/auth-form.tsx.
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return <AuthForm mode="login" />;
}
