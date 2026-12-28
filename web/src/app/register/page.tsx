// Address /register. The form itself is in components/auth-form.tsx.
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return (
    // the page to open afterwards is in the address, which is known only in the browser
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
