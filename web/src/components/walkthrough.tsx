"use client";
// The walkthrough video with its chapters. The film has no sound, so every chapter also
// says in words what it shows. That helps people who cannot see the film, too.
import { useRef, useState } from "react";
import { useText } from "@/lib/i18n";
import { cx } from "./ui";

// [start in seconds, title, text]
const chapters = [
  [0, "w1", "w1t"],
  [18.7, "w2", "w2t"],
  [59.4, "w3", "w3t"],
  [90.6, "w4", "w4t"],
] as const;

export function Walkthrough() {
  const { t, n } = useText();
  const film = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0); // the chapter that is playing
  const jump = (seconds: number) => {
    const v = film.current;
    if (!v) return;
    v.currentTime = seconds;
    void v.play().catch(() => {}); // some phones only play after a tap on the film itself
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
      {/* preload="none": the film is loaded only when somebody wants to see it */}
      <video
        ref={film}
        controls
        playsInline
        muted
        preload="none"
        poster="/walkthrough.jpg"
        width={1600}
        height={900}
        aria-label={t("walkTitle")}
        className="aspect-video h-auto w-full rounded-lg border-3 border-edge bg-black shadow-[5px_5px_0_var(--edge)]"
        onTimeUpdate={(e) => {
          const at = e.currentTarget.currentTime;
          setNow(chapters.findLastIndex(([start]) => at >= start));
        }}
      >
        <source src="/walkthrough.mp4" type="video/mp4" />
      </video>
      <ol className="grid content-start gap-3">
        {chapters.map(([start, title, text], i) => (
          <li key={title}>
            <button type="button" onClick={() => jump(start)} aria-current={i === now || undefined} className={cx("flex w-full items-start gap-3 rounded-lg border-3 border-edge p-3 text-left", i === now ? "bg-desh text-black" : "bg-card hover:bg-sheet")}>
              <span aria-hidden className="w-7 text-center font-head text-3xl leading-none font-extrabold">
                {n(i + 1)}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{t(title)}</span>
                <span className={cx("block text-sm", i !== now && "text-soft")}>{t(text)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
