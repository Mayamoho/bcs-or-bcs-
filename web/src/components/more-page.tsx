"use client";
// "More" on a phone: every page that has no place in the bar at the bottom.
import { LogOut } from "lucide-react";
import { useText } from "@/lib/i18n";
import { logout, useMe } from "@/lib/session";
import { Tile, type ShapeName, type Tone } from "./blocks";
import { menu } from "./shell";
import { Button, LinkButton } from "./ui";

/** Colour and shape of each page. */
const looks: Record<string, [Tone, ShapeName?]> = {
  "/home": ["white"],
  "/past": ["sky", "steps"],
  "/search": ["white"],
  "/quiz": ["mint", "bolt"],
  "/challenge": ["orange", "sun"],
  "/play": ["lime", "bolt"],
  "/vault": ["pink", "ring"],
  "/progress": ["mint", "steps"],
  "/streak": ["orange", "sun"],
  "/leaderboard": ["yellow", "steps"],
  "/coach": ["lilac", "flower"],
  "/results": ["white"],
  "/me": ["white"],
  "/features": ["sky", "flower"],
  "/walkthrough": ["pink", "ring"],
  "/faq": ["lime", "ring"],
  "/pricing": ["mint", "sun"],
};

export function MorePage() {
  const { t } = useText();
  const me = useMe();
  return (
    <>
      <h1>{t("moreTitle")}</h1>
      {menu.map((group) => (
        <section key={group.title} className="mt-7">
          <h2 className="mb-3">{t(group.title)}</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {group.items.map(([href, name, icon]) => (
              <li key={href}>
                <Tile href={href} tone={looks[href][0]} shape={looks[href][1]} icon={icon} title={t(name)} className="h-full min-h-36" />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="mt-8 flex flex-wrap gap-4">
        {me.data && me.data.role !== "learner" && (
          <LinkButton href="/admin" kind="quiet">
            {t("admin")}
          </LinkButton>
        )}
        <Button kind="quiet" onClick={() => void logout()}>
          <LogOut className="size-5" aria-hidden /> {t("logout")}
        </Button>
      </div>
    </>
  );
}
