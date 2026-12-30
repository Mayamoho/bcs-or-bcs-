"use client";
// The frame around the pages: brand, navigation and the login check.
import { Archive, ChartNoAxesColumn, CircleHelp, CirclePlay, Flame, GraduationCap, House, LayoutGrid, LibraryBig, ListOrdered, Moon, Search, SlidersHorizontal, Sparkles, Sun, Swords, Tag, Trophy, UserRound, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { setLang, useText } from "@/lib/i18n";
import { useMe, useStreak, useSubscription } from "@/lib/session";
import { switchTheme } from "@/lib/theme";
import { Shape, toneClass } from "./blocks";
import { BrandMark } from "./deshi";
import { BackButton, cx, LinkButton, Load, Loading } from "./ui";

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
    <button type="button" lang={other} onClick={() => setLang(other)} className="min-h-11 rounded-lg px-2.5 font-medium hover:bg-sheet max-[359px]:px-1">
      {other === "bn" ? "বাংলা" : "English"}
    </button>
  );
}

/** Light or dark. The CSS shows the right picture, so the button needs no state of its own. */
export function ThemeButton() {
  const { t } = useText();
  return (
    <button type="button" aria-label={t("theme")} title={t("theme")} onClick={switchTheme} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-3 border-edge bg-card hover:bg-sheet">
      <Moon className="size-5 dark:hidden" strokeWidth={2.5} aria-hidden />
      <Sun className="hidden size-5 dark:block" strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/** The pages that need no login. They are tabs under the header, on a phone too. A phone has no room
    for a fifth tab, so the FAQ is linked from the first page there. */
const openPages = [
  ["/", "firstNav"],
  ["/features", "features"],
  ["/walkthrough", "walkNav"],
  ["/pricing", "pricing"],
  ["/faq", "faqNav"],
] as const;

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
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-2 max-[359px]:px-2">
          <Brand />
          <div className="flex items-center gap-1 max-[359px]:gap-0 sm:gap-2 md:order-last">
            <LangButton />
            {/* logged-in visitors go to their home page, all others to the login */}
            <Link href={me.data ? "/home" : "/login"} className="flex min-h-11 items-center rounded-lg px-2.5 font-medium whitespace-nowrap hover:bg-sheet max-[359px]:mr-1 max-[359px]:px-1.5">
              {me.data ? t("home") : t("login")}
            </Link>
            <ThemeButton />
          </div>
          {/* the tabs: a second row on a phone, in the middle of the header on a computer */}
          <nav aria-label="Main" className="flex w-full gap-1 md:w-auto md:gap-2">
            {openPages.map(([href, key]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cx("flex min-h-11 flex-auto items-center justify-center rounded-full border-3 px-2 text-sm font-semibold whitespace-nowrap sm:px-4 sm:text-base md:px-3 lg:px-4", href === "/faq" && "max-sm:hidden", path === href ? "border-edge bg-ink text-card" : "border-transparent hover:bg-sheet")}>
                {t(key)}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {path !== "/" && (
        <div className="mx-auto max-w-6xl px-4 pt-3">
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

/** The learner pages: address, name in the dictionary, icon. A phone has room for the first group
    of `phone` and "More", which leads to all the others. */
type Entry = readonly [href: string, name: "home" | "searchNav" | "pastNav" | "quizNav" | "challengeNav" | "play" | "vault" | "progress" | "resultsNav" | "streakNav" | "ranking" | "coach" | "me" | "features" | "walkNav" | "faqNav" | "pricing", icon: LucideIcon];
export const menu: { title: "groupLearn" | "groupMe" | "groupApp"; items: Entry[] }[] = [
  {
    title: "groupLearn",
    items: [
      ["/home", "home", House],
      ["/past", "pastNav", LibraryBig],
      ["/search", "searchNav", Search],
      ["/quiz", "quizNav", SlidersHorizontal],
      ["/challenge", "challengeNav", Swords],
      ["/play", "play", Zap],
      ["/vault", "vault", Archive],
    ],
  },
  {
    title: "groupMe",
    items: [
      ["/progress", "progress", ChartNoAxesColumn],
      ["/streak", "streakNav", Flame],
      ["/leaderboard", "ranking", Trophy],
      ["/coach", "coach", GraduationCap],
      ["/results", "resultsNav", ListOrdered],
    ],
  },
  {
    title: "groupApp",
    items: [
      ["/me", "me", UserRound],
      ["/features", "features", Sparkles],
      ["/walkthrough", "walkNav", CirclePlay],
      ["/faq", "faqNav", CircleHelp],
      ["/pricing", "pricing", Tag],
    ],
  },
];
/** Reached from another page, so the side menu stays short. */
const inPage = ["/results", "/features", "/walkthrough", "/faq"];
const phone = ["/home", "/past", "/vault", "/progress"];
const phoneTabs = [...menu.flatMap((g) => g.items).filter(([href]) => phone.includes(href)), ["/more", "moreNav", LayoutGrid] as const];

/** Learner pages: a bar near the thumb on a phone, a side menu on a computer. */
export function LearnerShell({ children }: { children: ReactNode }) {
  const { t } = useText();
  const days = useStreak().data?.current;
  const path = usePathname();
  const open = (href: string) => path === href || path.startsWith(`${href}/`);
  // the search is a part of the question bank; all other pages without a tab belong to "More"
  const inTab = (href: string) => open(href) || (href === "/past" && path === "/search");
  const inMore = !phone.some(inTab);
  return (
    <RequireLogin>
      {/* on a computer: menu on the left, page on the right */}
      <div className="mx-auto max-w-7xl md:grid md:grid-cols-[14.5rem_1fr]">
        <div className="flex items-center justify-between gap-2 border-b-3 border-edge bg-card px-3 py-1.5 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-4 md:overflow-y-auto md:border-r-3 md:border-b-0 md:p-4 min-[1300px]:border-l-3">
          <Brand href="/home" />
          <div className="flex items-center gap-1 md:order-last md:mt-auto md:justify-between">
            <span className="max-[374px]:hidden md:hidden">
              <StreakChip />
            </span>
            <LangButton />
            <ThemeButton />
          </div>
          {/* the side menu */}
          <nav aria-label="Main" className="hidden gap-3 md:grid">
            {menu.map((group) => (
              <div key={group.title}>
                <p className="mb-0.5 px-3 text-sm text-soft">{t(group.title)}</p>
                {group.items.filter(([href]) => !inPage.includes(href)).map(([href, key, Icon]) => (
                  <Link key={href} href={href} aria-current={open(href) ? "page" : undefined} className={cx("flex min-h-9 items-center gap-3 rounded-full border-3 px-3 leading-tight", open(href) ? "border-edge bg-ink font-semibold text-card" : "border-transparent hover:bg-sheet")}>
                    <Icon className="size-5 shrink-0" aria-hidden />
                    {t(key)}
                    {href === "/streak" && !!days && <span className="ml-auto rounded-full bg-marker px-2 py-1 text-xs font-semibold text-black tabular-nums">{t("streakValue", { n: days })}</span>}
                  </Link>
                ))}
              </div>
            ))}
            <p className="flex flex-wrap gap-x-3 px-3 text-sm">
              {([["/features", "features"], ["/faq", "faqNav"], ["/walkthrough", "walkNav"]] as const).map(([href, key]) => (
                <Link key={href} href={href} className="inline-flex min-h-8 items-center text-link underline underline-offset-4">
                  {t(key)}
                </Link>
              ))}
            </p>
          </nav>
          <ProBox />
        </div>
        {/* the page itself; the space below keeps the last line above the bar of a phone */}
        <main className="min-w-0 px-4 pt-4 pb-32 md:px-8 md:pt-6 md:pb-10">
          {/* Home is the start, so there is nothing to go back to */}
          {path !== "/home" && (
            <div className="mb-4 md:mb-5">
              <BackButton />
            </div>
          )}
          {children}
        </main>
      </div>
      {/* the bar of a phone floats above the page. The open page has a yellow field. */}
      <nav aria-label="Main" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-md gap-0.5 rounded-full bg-ink p-1.5 text-card shadow-[0_0_0_3px_var(--paper)] md:hidden">
        {phoneTabs.map(([href, key, Icon]) => {
          const active = href === "/more" ? inMore : inTab(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cx("flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[0.6875rem] leading-tight font-semibold", active && "bg-marker text-black")}>
              <Icon className="size-6 shrink-0" strokeWidth={active ? 2.5 : 2} aria-hidden />
              {/* a word that fits into a fifth of a small phone */}
              {t(key === "pastNav" ? "pastTab" : key)}
            </Link>
          );
        })}
      </nav>
    </RequireLogin>
  );
}

/** The flame with the days in a row. It opens the streak page. */
function StreakChip() {
  const { t, n } = useText();
  const days = useStreak().data?.current;
  if (days === undefined) return null; // still loading, or no connection
  return (
    <Link href="/streak" aria-label={t("streak", { n: days })} className="flex min-h-11 items-center gap-1 rounded-full border-3 border-edge bg-card px-2.5 font-head text-lg leading-none font-extrabold tabular-nums hover:bg-sheet">
      <Flame className={cx("size-5", days > 0 ? "fill-[#ffb155] text-ink" : "text-soft")} aria-hidden /> {n(days)}
    </Link>
  );
}

/** At the end of the side menu, only for learners on the Free plan. */
function ProBox() {
  const { t } = useText();
  const plan = useSubscription();
  if (plan.data?.is_pro !== false) return null;
  return (
    <aside className={cx("relative hidden shrink-0 overflow-hidden rounded-xl border-3 border-edge p-3.5 md:block [@media(max-height:830px)]:hidden", toneClass("orange"))}>
      <Shape name="sun" className="absolute -top-6 -right-7 size-24" fill="#ffd91f" />
      <p className="relative pr-10 font-head text-lg leading-tight font-extrabold">{t("proBoxTitle")}</p>
      <p className="relative mt-1 mb-3 text-sm leading-snug">{t("proBoxText")}</p>
      <LinkButton href="/pricing" kind="quiet" className="relative w-full min-h-11! text-base!">
        {t("goPro")}
      </LinkButton>
    </aside>
  );
}
