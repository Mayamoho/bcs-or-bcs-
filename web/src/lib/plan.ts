// The study plan stays on this device for the week, with the days that are done. The server
// keeps no copy that belongs to a week, and asking again would use up AI requests.
import type { AiAnswer, Strategy } from "./types";

export type SavedPlan = { answer: AiAnswer<Strategy>; made: string; done: number[] };
const prefix = "bcs-plan-";
const key = (user: string, lang: string) => `${prefix}${user}-${lang}`;

/** Reads the plan of this learner. Broken or blocked storage means "no plan". */
export function loadPlan(user: string, lang: string): SavedPlan | null {
  try {
    const plan = JSON.parse(localStorage.getItem(key(user, lang)) ?? "null") as SavedPlan | null;
    const s = plan?.answer?.content;
    return s?.goal && s.findings && s.daily_plan?.length === 7 && s.daily_plan.every((d) => d.steps) ? plan : null; // a plan of an older release has no steps
  } catch {
    return null;
  }
}

export function savePlan(user: string, lang: string, plan: SavedPlan) {
  try {
    localStorage.setItem(key(user, lang), JSON.stringify(plan));
  } catch {
    // storage is blocked; the plan lasts until the page closes
  }
}

/** After a logout nothing about the learner stays on the device. */
export function forgetPlans() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) localStorage.removeItem(k);
  } catch {
    // storage is blocked, so there is nothing to remove
  }
}
