"use client";
// The frame around the pages: brand, navigation and the login check.
import { Archive, ChartNoAxesColumn, GraduationCap, House, Moon, ScrollText, Sun, UserRound, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { setLang, useText } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import { switchTheme } from "@/lib/theme";
import { BrandMark } from "./deshi";
import { BackButton, cx, Load, Loading } from "./ui";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-12 shrink-0 items-center gap-2 font-head text-xl font-extrabold whitespace-nowrap max-[359px]:text-lg">
      <BrandMark />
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
    <button type="button" lang={other} onClick={() => setLang(other)} className="min-h-11 rounded-lg px-2.5 font-medium hover:bg-sheet max-[359px]:px-1.5">
      {other === "bn" ? "বাংলা" : "English"}
    </button>
  );
}

/** Light or dark. The CSS shows the right picture, so the button needs no state of its own. */
export function ThemeButton() {
  const { t } = useText();
  return (
    <button type="button" aria-label={t("theme")} title={t("theme")} onClick={switchTheme} className="press inline-flex size-11 shrink-0 items-center justify-center rounded-lg border-3 border-edge bg-card">
      <Moon className="size-5 dark:hidden" strokeWidth={2.5} aria-hidden />
      <Sun className="hidden size-5 dark:block" strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/** Header of pages that need no login. Every page but the first one has a Back button below it. */
export function PublicHeader() {
  const { t } = useText();
  const path = usePathname();
  // tells whether the visitor is logged in already
  const me = useMe();
  return (
    <>
      <header className="border-b-3 border-edge bg-card">
        {/* below 360 pixels everything moves a little closer together, so nothing leaves the screen */}
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2 max-[359px]:px-2">
          <Brand />
          <nav className="flex items-center gap-1 max-[359px]:gap-0 sm:gap-2">
            <Link href="/pricing" className="hidden min-h-11 items-center rounded-lg px-2.5 font-medium hover:bg-sheet sm:flex">
              {t("pricing")}
            </Link>
            <LangButton />
            {/* logged-in visitors go to their home page, all others to the login */}
            <Link href={me.data ? "/home" : "/login"} className="flex min-h-11 items-center rounded-lg px-2.5 font-medium whitespace-nowrap hover:bg-sheet max-[359px]:mr-1 max-[359px]:px-1.5">
              {me.data ? t("home") : t("login")}
            </Link>
            <ThemeButton />
          </nav>
        </div>
      </header>
      {path !== "/" && (
        <div className="mx-auto max-w-5xl px-4 pt-3">
          <BackButton />
        </div>
      )}
    </>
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
    if (loggedOut) router.replace(`/login?next=${encodeURIComponent(path + window.location.search)}`); // with ?plan=... of a chosen plan
    if (wrongRole) router.replace("/home");
  }, [loggedOut, wrongRole, router, path]);
  // show nothing of the page while leaving it
  if (loggedOut || wrongRole) return <Loading />;
  return <Load query={me}>{() => children}</Load>;
}

/** The learner pages: address, name in the dictionary, icon. A phone has room for five tabs, so
    past exams and quick practice are in the menu of a computer only. Home leads to both. */
const tabs = [
  ["/home", "home", House],
  ["/past", "pastNav", ScrollText],
  ["/play", "play", Zap],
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
        <div className="flex items-center justify-between border-b-3 border-edge bg-card px-4 py-1.5 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-3 md:border-r-3 md:border-b-0 min-[1180px]:border-l-3 md:py-4">
          <Brand href="/home" />
          <div className="flex items-center justify-between gap-2 md:order-last md:mt-auto">
            <LangButton />
            <ThemeButton />
          </div>
          {/* fixed at the bottom of a phone, near the thumb; part of the side menu on a computer */}
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex gap-1 border-t-3 border-edge bg-card px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:static md:flex-col md:border-0 md:p-0">
            {tabs.map(([href, key, Icon]) => {
              // marks the page that is open
              const active = path.startsWith(href);
              const extra = href === "/past" || href === "/play";
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cx("min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs md:min-h-11 md:flex-none md:flex-row md:justify-start rounded-md border-2 md:gap-3 md:px-3 md:text-base", extra ? "hidden md:flex" : "flex", active ? "border-edge bg-deep font-semibold text-white" : "border-transparent hover:bg-sheet")}>
                  <Icon className="size-6 md:size-5" strokeWidth={active ? 2.5 : 1.75} aria-hidden />
                  {t(key)}
                </Link>
              );
            })}
          </nav>
        </div>
        {/* the page itself; the space below keeps the last line above the tabs of a phone */}
        <main className="min-w-0 px-4 pt-4 pb-28 md:px-8 md:pt-6 md:pb-8">
          {/* Home is the start, so there is nothing to go back to */}
          {path !== "/home" && (
            <div className="mb-4 md:mb-5">
              <BackButton />
            </div>
          )}
          {children}
        </main>
      </div>
    </RequireLogin>
  );
}
