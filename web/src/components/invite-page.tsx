"use client";
// What a friend sees after opening the link of a challenge. No login is needed to look at it.
import { useQuery } from "@tanstack/react-query";
import { Swords } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { useMe } from "@/lib/session";
import type { Invitation } from "@/lib/types";
import { Shape } from "./blocks";
import { useFacts } from "./challenge-page";
import { PublicHeader } from "./shell";
import { LinkButton, Load } from "./ui";

export function InvitePage({ code }: { code: string }) {
  const { t, date } = useText();
  const facts = useFacts();
  const me = useMe();
  const invitation = useQuery({ queryKey: ["invite", code], queryFn: () => api<Invitation>(`/challenges/${code}/invite`) });
  const board = `/challenge/${code}`;
  const next = `?next=${encodeURIComponent(board)}`; // after the login the challenge opens
  const gone = invitation.error instanceof ApiError && invitation.error.status === 404;
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-16">
        {gone ? (
          <div className="grid justify-items-start gap-4">
            <h1>{t("challengeNav")}</h1>
            <p className="text-lg">{t("challengeGone")}</p>
            <LinkButton href="/try">{t("miniStart")}</LinkButton>
          </div>
        ) : (
          <Load query={invitation}>
            {(c) => (
              <section className="box overflow-hidden">
                <div className="on-deep relative grid justify-items-start gap-5 overflow-hidden bg-deep p-6 text-ink sm:p-9">
                  <Shape name="sun" className="absolute -top-14 -right-14 size-48 sm:size-64" fill="#ffb155" />
                  <Shape name="flower" className="absolute -right-10 -bottom-12 size-36 max-sm:hidden" fill="#ff9dd8" />
                  <span aria-hidden className="relative flex size-16 items-center justify-center rounded-2xl border-3 border-[#0c0912] bg-marker text-black">
                    <Swords className="size-9" />
                  </span>
                  <div className="relative pr-16">
                    <h1>{t("challengeBy", { name: c.by })}</h1>
                    <p className="mt-3 text-lg">{facts(c)}</p>
                    <p>
                      {c.open ? t("challengeOpen", { d: date(c.closes_at) }) : t("challengeClosed")}
                      {c.players > 0 && `, ${t("challengePlayersN", { n: c.players })}`}
                    </p>
                  </div>
                  {me.data ? (
                    <LinkButton href={board}>{t(c.open ? "challengeJoin" : "challengeSee")}</LinkButton>
                  ) : c.open ? (
                    <div className="relative grid gap-3">
                      <div className="flex flex-wrap gap-4">
                        <LinkButton href={`/register${next}`}>{t("challengeJoin")}</LinkButton>
                        <LinkButton href={`/login${next}`} kind="quiet">
                          {t("login")}
                        </LinkButton>
                      </div>
                      <p className="max-w-prose text-sm">{t("challengeFree")}</p>
                    </div>
                  ) : (
                    <LinkButton href="/try">{t("miniStart")}</LinkButton>
                  )}
                </div>
              </section>
            )}
          </Load>
        )}
      </main>
    </>
  );
}
