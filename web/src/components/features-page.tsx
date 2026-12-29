"use client";
// The Features tab: everything the app can do, in six groups. Each card opens its page.
import { Archive, Award, Bookmark, BookOpenText, Bus, CalendarDays, ChartNoAxesColumn, CircleDot, Clock, Dices, FileText, Flag, Flame, Grid3x3, Layers, LibraryBig, ListChecks, ListTree, MessageCircle, Play, Repeat, Route, Search, SlidersHorizontal, Sparkles, Swords, Target, Trophy, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { groups, type Feature, type Who } from "@/lib/features";
import { useText } from "@/lib/i18n";
import { Badge, Shape, toneClass } from "./blocks";
import { RideDemo } from "./deshi";
import { PublicHeader } from "./shell";
import { cx, LinkButton } from "./ui";

const icons: Record<string, LucideIcon> = {
  archive: Archive, award: Award, bookmark: Bookmark, circle: CircleDot, search: Search, sliders: SlidersHorizontal, swords: Swords, book: BookOpenText, bus: Bus, calendar: CalendarDays, chart: ChartNoAxesColumn, check: ListChecks, clock: Clock, dice: Dices, file: FileText, flag: Flag, flame: Flame, grid: Grid3x3,
  layers: Layers, library: LibraryBig, list: ListTree, message: MessageCircle, play: Play, repeat: Repeat, route: Route, sparkles: Sparkles, target: Target, trophy: Trophy, zap: Zap,
};
const names: Record<Who, "forAll" | "forFree" | "forPro"> = { all: "forAll", free: "forFree", pro: "forPro" };

export function FeaturesPage() {
  const { t, lang } = useText();
  const count = groups.reduce((sum, g) => sum + g.items.length, 0);
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-14">
        <section className="box on-deep relative overflow-hidden bg-deep! p-6 text-ink sm:p-10">
          <Shape name="flower" className="absolute -top-10 -right-8 size-36 sm:size-56" fill="#ff9dd8" />
          <Shape name="steps" className="absolute -right-6 -bottom-8 hidden size-44 sm:right-44 sm:block" fill="#93f2d5" />
          <div className="relative max-w-xl pr-16">
            <p className="font-head text-xl font-extrabold">{t("featuresN", { n: count })}</p>
            <h1>{t("featuresTitle")}</h1>
            <p className="mt-3 text-lg">{t("featuresText")}</p>
          </div>
        </section>

        {groups.map((g) => (
          <section key={g.title.en} className="mt-12">
            <h2 className="mb-4 flex items-center gap-3 text-3xl">
              <span aria-hidden className={cx("size-8 rounded-full border-3 border-[#0c0912]", toneClass(g.tone))} />
              {g.title[lang]}
            </h2>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((f) => (
                <li key={f.title.en}>
                  <FeatureCard feature={f} tone={g.tone} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* something to touch: what a score means on the metro line */}
        <section className="box on-deep relative mt-14 bg-deep! p-5 text-ink sm:p-8">
          <h2 className="text-3xl">{t("onRoute")}</h2>
          <p className="mt-1 max-w-prose text-soft">{t("lineNote")}</p>
          <div className="mt-6">
            <RideDemo />
          </div>
        </section>

        <div className="mt-10 flex flex-wrap gap-4">
          <LinkButton href="/register">{t("startFree")}</LinkButton>
          <LinkButton href="/walkthrough" kind="quiet">
            {t("watch")}
          </LinkButton>
        </div>
      </main>
    </>
  );
}

/** Title, one sentence, and who can use it. */
function FeatureCard({ feature: f, tone }: { feature: Feature; tone: (typeof groups)[number]["tone"] }) {
  const { t, lang } = useText();
  return (
    <Link href={f.href} className={cx("box press flex h-full gap-3.5 p-4", toneClass(tone))}>
      <Badge icon={icons[f.icon]} />
      <span className="min-w-0">
        <span className="block font-head text-xl leading-tight font-extrabold">{f.title[lang]}</span>
        <span className="mt-1 block leading-snug text-soft">{f.text[lang]}</span>
        <span className={cx("mt-2.5 inline-block rounded-full border-2 border-edge px-3 text-sm leading-6 font-semibold", f.who === "pro" ? "bg-[#0c0912] text-white" : "bg-card")}>{t(names[f.who])}</span>
      </span>
    </Link>
  );
}
