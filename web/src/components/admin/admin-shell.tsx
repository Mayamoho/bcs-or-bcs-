"use client";
// The frame around all admin pages.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout, useMe } from "@/lib/session";
import { Brand, RequireLogin, ThemeButton } from "../shell";
import { BackButton, cx } from "../ui";

// [address, name, may editors open it?]
const pages: [string, string, boolean][] = [
  ["/admin", "Overview", false],
  ["/admin/questions", "Questions", true],
  ["/admin/subjects", "Subjects and topics", true],
  ["/admin/reports", "Problem reports", true],
  ["/admin/users", "Users", false],
  ["/admin/results", "Exam results", false],
  ["/admin/subscriptions", "Subscriptions", false],
  ["/admin/rules", "Exam rules and limits", false],
  ["/admin/offers", "Plans and partner codes", false],
  ["/admin/audit", "Change log", false],
];

/** Frame of the admin pages: a side menu on a computer, a scrolling row on a phone. */
export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const me = useMe();
  // editors see only the pages about questions
  const editor = me.data?.role === "editor";
  return (
    <RequireLogin staff>
      <div className="mx-auto max-w-7xl md:grid md:grid-cols-[14rem_1fr]">
        <div className="border-b-3 border-edge bg-card px-4 py-2 md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto md:border-r-3 md:border-b-0 min-[1300px]:border-l-3 md:py-4">
          <div className="flex items-center justify-between">
            <Brand href="/admin" />
            {/* on a phone these links are at the top, on a computer at the bottom of the menu */}
            <AccountLinks className="flex md:hidden" />
          </div>
          <nav aria-label="Admin" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-2 md:flex-col md:px-0">
            {pages
              .filter(([, , forEditors]) => !editor || forEditors)
              .map(([href, name]) => {
                // "/admin" is the start of every address here, so it must match exactly
                const active = href === "/admin" ? path === href : path.startsWith(href);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cx("flex min-h-11 shrink-0 items-center rounded-md border-2 px-3 whitespace-nowrap md:whitespace-normal md:leading-tight", active ? "border-edge bg-deep font-semibold text-white" : "border-transparent hover:bg-sheet")}>
                    {name}
                  </Link>
                );
              })}
          </nav>
          <AccountLinks className="hidden md:mt-auto md:grid md:pt-6" />
        </div>
        <main className="min-w-0 px-4 pt-3 pb-16 md:px-8 md:pt-6 md:pb-8">
          {/* the first page of the menu is the start */}
          {path !== (editor ? "/admin/questions" : "/admin") && (
            <div className="mb-4 md:mb-5">
              <BackButton label="Back" />
            </div>
          )}
          {children}
        </main>
      </div>
    </RequireLogin>
  );
}

/** The way to the learner app and out of the account. */
function AccountLinks({ className }: { className: string }) {
  return (
    <div className={className}>
      <Link href="/home" className="flex min-h-11 items-center px-2 text-sm font-medium whitespace-nowrap md:px-3 md:text-base">
        Learner app
      </Link>
      <button type="button" onClick={logout} className="min-h-11 px-2 text-left text-sm font-medium whitespace-nowrap md:px-3 md:text-base">
        Log out
      </button>
      <ThemeButton />
    </div>
  );
}
