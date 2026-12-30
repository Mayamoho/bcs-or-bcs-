"use client";
// "More" on a phone: every page that has no place in the bar at the bottom.
import { LogOut } from "lucide-react";
import { useText } from "@/lib/i18n";
import { logout, useMe } from "@/lib/session";
import Link from "next/link";
import { menu } from "./shell";
import { Button, LinkButton } from "./ui";

export function MorePage() {
  const { t } = useText();
  const me = useMe();
  return (
    <>
      <h1>{t("moreTitle")}</h1>
      {menu.map((group) => (
        <section key={group.title} className="mt-7">
          <h2 className="mb-3">{t(group.title)}</h2>
          <ul className="box grid gap-1 p-2 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map(([href, name, Icon]) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 items-center gap-3 rounded-md px-3 py-2 font-medium hover:bg-sheet">
                  <Icon className="size-5 shrink-0 text-link" aria-hidden />
                  {t(name)}
                </Link>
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
