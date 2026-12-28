"use client";
// An address that does not exist. It still has the header, a Back button and a way to the start.
import { PublicHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui";
import { useText } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useText();
  return (
    <>
      <PublicHeader />
      <main className="mx-auto grid max-w-5xl justify-items-start gap-5 px-4 pt-6 pb-16">
        <h1>{t("noPage")}</h1>
        <p className="text-lg">{t("noPageText")}</p>
        <LinkButton href="/">{t("toStart")}</LinkButton>
      </main>
    </>
  );
}
