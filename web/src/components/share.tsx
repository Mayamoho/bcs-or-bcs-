"use client";
// Sends a sentence and a link to a friend.
import { Share2 } from "lucide-react";
import { useState } from "react";
import { useText } from "@/lib/i18n";
import { Button } from "./ui";

/** Opens the share menu of the phone. Without one, sentence and link go to the clipboard. */
export function ShareButton({ text, path = "", label, kind = "quiet" }: { text: string; path?: string; label: string; kind?: "main" | "quiet" }) {
  const { t } = useText();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.origin + path;
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {
      // the learner closed the menu, or the browser forbids it: nothing to do
    }
  };
  return (
    <Button kind={kind} onClick={() => void share()}>
      <Share2 className="size-5" aria-hidden /> {copied ? t("copied") : label}
    </Button>
  );
}
