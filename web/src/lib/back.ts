// The way back. Every page has a Back button, and it does the same as the Back button of the phone:
// it opens the page that was open before. A running exam asks first.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

/** The browser's list of open pages. It holds only pages of this site. Older browsers do not have it. */
type History = { currentEntry: { index: number } | null };

/** The page above this one. Back opens it when nothing was open before, for example after a link in a chat. */
export function parentOf(path: string, query = ""): string {
  if (path === "/vault" && query) return "/vault"; // from one topic to all topics
  if (path === "/checkout") return "/pricing";
  if (path.startsWith("/play/")) return "/play";
  if (path.startsWith("/past/")) return "/past";
  if (path.startsWith("/challenge/")) return "/challenge";
  if (path === "/results" || path.startsWith("/result/")) return "/progress";
  if (path === "/search") return "/past";
  if (path.startsWith("/admin/results/")) return "/admin/results";
  if (path.startsWith("/admin/")) return "/admin";
  if (["/login", "/register", "/pricing", "/try", "/features", "/walkthrough", "/faq"].includes(path) || path.startsWith("/c/")) return "/";
  return "/home";
}

/** Keeps the page on the screen while something is running. There is one barrier at most. */
let barrier: { here: string; ask: () => void } | null = null;

/** Hears of every step back or forward before the router does; see instrumentation-client.ts. */
export function onStep(e: PopStateEvent) {
  if (!barrier) return;
  e.stopImmediatePropagation(); // the router never hears of it, so the page stays
  if (window.location.href === barrier.here) return; // this is our own return
  window.history.forward(); // the address is already the page before: return to ours
  barrier.ask();
}

/** Gives the function behind every Back button. */
export function useBack() {
  const router = useRouter();
  const path = usePathname();
  return () => {
    if (barrier) return barrier.ask();
    const pages = (window as { navigation?: History }).navigation;
    if ((pages?.currentEntry?.index ?? 0) > 0) router.back();
    else router.replace(parentOf(path, window.location.search)); // replace: two pages can never lead to each other
  };
}

/** While `on` is true, Back calls `ask` and the page stays. This holds for our own button and for
    the button or the swipe of the phone. The returned function leaves the page after all. */
export function useStay(on: boolean, ask: () => void) {
  const back = useBack();
  const onBack = useEffectEvent(ask); // always the newest version, without starting again
  useEffect(() => {
    if (!on) return;
    barrier = { here: window.location.href, ask: () => onBack() };
    return () => {
      barrier = null;
    };
  }, [on]);
  return () => {
    barrier = null;
    back();
  };
}
