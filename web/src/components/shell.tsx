"use client";
// The frame around the pages: brand, navigation and the login check.
import { Archive, ChartNoAxesColumn, GraduationCap, House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { setLang, useText } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { cx, Load, Loading } from "./ui";

/** Two bubbles, one of them filled: the whole exam in one picture. */
export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-12 items-center gap-2 text-lg font-bold font-stretch-[85%]">
      <span aria-hidden className="flex gap-1">
        <span className="size-3.5 rounded-full bg-ink" />
        <span className="size-3.5 rounded-full border-2 border-print" />
      </span>
      BCS or BCS
    </Link>
  );
}

/** Switches between English and Bangla. The button shows the other language in its own script. */
export function LangButton() {
  const { lang } = useText();
  // the language that the button switches to
  const other = lang === "bn" ? "en" : "bn";
  return (
    <button type="button" lang={other} onClick={() => setLang(other)} className="min-h-12 rounded-full px-3 font-medium text-print">
      {other === "bn" ? "বাংলা" : "English"}
    </button>
  );
}

/** Header of pages that need no login. */
export function PublicHeader() {
  const { t } = useText();
  // tells whether the visitor is logged in already
  const me = useMe();
  return (
    <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
      <Brand />
      <nav className="flex items-center">
        <LangButton />
        <Link href="/pricing" className="hidden min-h-12 items-center px-3 font-medium sm:flex">
          {t("pricing")}
        </Link>
        {/* logged-in visitors go to their home page, all others to the login */}
        <Link href={me.data ? "/home" : "/login"} className="flex min-h-12 items-center px-3 font-medium">
          {me.data ? t("home") : t("login")}
        </Link>
      </nav>
    </header>
  );
}

/** Shows its content only to people who are logged in. The API checks every request again. */
export function RequireLogin({ children, staff }: { children: ReactNode; staff?: boolean }) {
  // asks the API who is logged in
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  // 401 means there is no valid login
  const loggedOut = me.error instanceof ApiError && me.error.status === 401;
  // learners may not open staff pages
  const wrongRole = staff && me.data?.role === "learner";
  // Leave the page. `next` brings the person back here after the login.
  useEffect(() => {
    if (loggedOut) router.replace(`/login?next=${encodeURIComponent(path)}`);
    if (wrongRole) router.replace("/home");
  }, [loggedOut, wrongRole, router, path]);
  // show nothing of the page while leaving it
  if (loggedOut || wrongRole) return <Loading />;
  return <Load query={me}>{() => children}</Load>;
}

/** The five learner pages: address, name in the dictionary, icon. */
const tabs = [
  ["/home", "home", House],
  ["/vault", "vault", Archive],
  ["/progress", "progress", ChartNoAxesColumn],
  ["/coach", "coach", GraduationCap],
  ["/me", "me", UserRound],
] as const;

/** Learner pages: tabs at the bottom of a phone, a side menu on a computer. */
export function LearnerShell({ children }: { children: ReactNode }) {
  const { t } = useText();
  const path = usePathname();
  return (
    <RequireLogin>
      {/* on a computer: menu on the left, page on the right */}
      <div className="mx-auto max-w-6xl md:grid md:grid-cols-[13rem_1fr]">
        <div className="flex items-center justify-between px-4 pt-1 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-2 md:border-r md:border-line md:py-4">
          <Brand href="/home" />
          <div className="md:order-last md:mt-auto">
            <LangButton />
          </div>
          {/* fixed at the bottom of a phone, near the thumb; part of the side menu on a computer */}
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:gap-1 md:border-0">
            {tabs.map(([href, key, Icon]) => {
              // marks the page that is open
              const active = path.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cx("flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-full md:px-4 md:text-base", active ? "font-bold text-ink md:bg-sheet" : "text-soft")}>
                  <Icon className="size-6 md:size-5" strokeWidth={active ? 2.5 : 1.75} aria-hidden />
                  {t(key)}
                </Link>
              );
            })}
          </nav>
        </div>
        {/* the page itself; the space below keeps the last line above the tabs of a phone */}
        <main className="min-w-0 px-4 pt-3 pb-28 md:px-8 md:py-8">{children}</main>
      </div>
    </RequireLogin>
  );
}
