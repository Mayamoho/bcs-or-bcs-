"use client";
// Small building blocks used on every page.
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ApiError, messageOf } from "@/lib/api";
import { useText } from "@/lib/i18n";
import type { Letter } from "@/lib/types";

/** Joins class names and leaves out the empty ones. */
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

// ---------------------------------------------------------------- buttons

const kinds = {
  main: "bg-ink text-white active:bg-ink/85",
  quiet: "border border-ink/25 bg-white text-ink active:bg-sheet",
  danger: "bg-bad text-white active:bg-bad/85",
  text: "text-print underline underline-offset-4",
};
type Kind = keyof typeof kinds;

/** The look of a button. Links that act like buttons use it too. */
export const buttonClass = (kind: Kind = "main", extra = "") =>
  cx("inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2 text-center font-semibold leading-tight disabled:opacity-50", kinds[kind], extra);

export function Button({ kind, busy, className, children, ...rest }: ComponentProps<"button"> & { kind?: Kind; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={busy || rest.disabled} className={buttonClass(kind, className)}>
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({ kind, className, ...rest }: ComponentProps<typeof Link> & { kind?: Kind; className?: string }) {
  return <Link {...rest} className={buttonClass(kind, className)} />;
}

// ---------------------------------------------------------------- forms

const inputClass = "w-full min-h-12 rounded-lg border border-ink/30 bg-white px-3 py-2 text-base aria-invalid:border-bad aria-invalid:border-2";

/** Shows a label, a control and its problem, and connects them for screen readers. */
function Labelled({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={cx("mt-1 text-sm", error ? "text-bad" : "text-soft")}>
          {note}
        </p>
      )}
    </div>
  );
}
type Extra = { label: string; error?: string; hint?: string };

export function Field({ label, error, hint, className, ...rest }: ComponentProps<"input"> & Extra) {
  return (
    <Labelled {...{ label, error, hint }}>
      {(p) => <input {...rest} {...p} className={cx(inputClass, className)} />}
    </Labelled>
  );
}
export function TextArea({ label, error, hint, className, ...rest }: ComponentProps<"textarea"> & Extra) {
  return (
    <Labelled {...{ label, error, hint }}>
      {(p) => <textarea rows={3} {...rest} {...p} className={cx(inputClass, className)} />}
    </Labelled>
  );
}
export function Select({ label, error, hint, className, ...rest }: ComponentProps<"select"> & Extra) {
  return (
    <Labelled {...{ label, error, hint }}>
      {(p) => <select {...rest} {...p} className={cx(inputClass, className)} />}
    </Labelled>
  );
}

/** The problem of one form field, if the API named it. */
export const fieldError = (error: unknown, name: string) => (error instanceof ApiError ? error.fields[name] : undefined);

/** A message for problems that do not belong to one field. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 text-bad">
      {messageOf(error)}
    </p>
  );
}

// ---------------------------------------------------------------- answer bubbles

/** The API sends shares from 0 to 1. People read percent. */
export const percent = (share: number) => Math.round(share * 100);

const banglaLetters: Record<Letter, string> = { A: "ক", B: "খ", C: "গ", D: "ঘ" }; // as printed on the real sheet

/** The letter of an option in the chosen language. */
export function useLetter() {
  const { lang } = useText();
  return (l: Letter) => (lang === "bn" ? banglaLetters[l] : l);
}

const tones = {
  empty: "border-print/60 bg-white text-print",
  ink: "border-ink bg-ink text-white",
  good: "border-good bg-good text-white",
  bad: "border-bad bg-bad text-white",
};
export type Tone = keyof typeof tones;

/** One circle of the answer sheet. */
export function Bubble({ tone = "empty", size = "size-9", className, children }: { tone?: Tone; size?: string; className?: string; children?: ReactNode }) {
  return (
    <span aria-hidden className={cx("inline-flex shrink-0 items-center justify-center rounded-full border-2 leading-none font-semibold", size, tones[tone], tone !== "empty" && "filled", className)}>
      {children}
    </span>
  );
}

/** A share (0 to 1) as a row of ten bubbles, for example 7 of 10 filled. */
export function BubbleRow({ share }: { share: number }) {
  const { t } = useText();
  const filled = Math.round(share * 10);
  return (
    <span role="img" aria-label={t("accuracy", { n: percent(share) })} className="flex gap-1">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={cx("size-3 rounded-full border-[1.5px]", i < filled ? tones.ink : tones.empty)} />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- waiting and problems

/** Shown while data loads. After five seconds it explains the slow start of the free server. */
export function Loading() {
  const { t } = useText();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-4 py-20 text-center text-soft">
      <LoaderCircle className="size-7 animate-spin text-print" aria-hidden />
      <p>{slow ? t("waking") : t("loading")}</p>
    </div>
  );
}

/** Shows loading, a problem with a retry button, or the finished content. */
export function Load<T>({ query, children }: { query: { data?: T; error: unknown; refetch: () => unknown }; children: (data: T) => ReactNode }) {
  const { t } = useText();
  if (query.data !== undefined) return children(query.data);
  if (!query.error) return <Loading />;
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <p>{messageOf(query.error)}</p>
      <Button kind="quiet" onClick={() => query.refetch()}>
        {t("retry")}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- dialog, tabs, pager, lock

/** A window over the page. The browser handles focus and the Escape key. */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const box = ref.current;
    box?.showModal();
    return () => box?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault(); // React decides when the window closes
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()} // a tap on the dark area
      className={cx("fixed inset-x-0 mx-auto mt-auto mb-0 max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-0 text-ink sm:my-auto sm:rounded-2xl", wide ? "max-w-2xl" : "max-w-md")}
    >
      <div className="p-5">
        <h2 id={id} className="mb-3">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

/** Two or three choices of which one is active. */
export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-ink/25 p-1">
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className={cx("min-h-10 rounded-full px-4 font-medium", key === value ? "bg-ink text-white" : "text-ink")}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** Buttons for long lists. It disappears when everything fits on one page. */
export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (page: number) => void }) {
  const { t, n } = useText();
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return null;
  return (
    <nav aria-label={t("page")} className="mt-4 flex items-center justify-between gap-3">
      <Button kind="quiet" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t("prev")}
      </Button>
      <span className="tabular-nums text-soft">
        {t("page")} {n(page)} / {n(last)}
      </span>
      <Button kind="quiet" disabled={page >= last} onClick={() => onPage(page + 1)}>
        {t("next")}
      </Button>
    </nav>
  );
}

/** Explains what Pro adds at the place where it is missing. */
export function ProLock({ text }: { text: string }) {
  const { t } = useText();
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-print/60 bg-sheet p-4">
      <p>{text}</p>
      <LinkButton href="/pricing">{t("goPro")}</LinkButton>
    </div>
  );
}
