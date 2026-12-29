"use client";
// The search box. It stands on the search page and at the top of the question bank.
import { Search } from "lucide-react";
import type { FormEvent } from "react";
import { useText } from "@/lib/i18n";
import { Button, inputClass } from "./ui";

/** Calls onSearch with the words when somebody presses Enter or the button. */
export function SearchForm({ start = "", onSearch }: { start?: string; onSearch: (text: string) => void }) {
  const { t } = useText();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (text) onSearch(text);
  };
  return (
    <form role="search" onSubmit={submit}>
      <div className="flex gap-2.5">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t("searchLabel")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-soft" aria-hidden />
          <input type="search" name="q" defaultValue={start} maxLength={100} placeholder={t("searchLabel")} enterKeyHint="search" className={`${inputClass} pl-11!`} />
        </label>
        <Button type="submit">{t("searchGo")}</Button>
      </div>
      <p className="mt-1.5 text-sm text-soft">{t("searchHint")}</p>
    </form>
  );
}
