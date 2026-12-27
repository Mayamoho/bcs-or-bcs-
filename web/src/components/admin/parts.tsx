"use client";
// Pieces shared by all admin pages. Admin pages are in English, for staff.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { List } from "@/lib/types";
import { Button, cx, Dialog, FormError, Load, Pager } from "../ui";

/** Dates and numbers look the same for all staff. */
export const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");
export const moment = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const taka = (n: number) => `৳${n.toLocaleString("en-GB")}`;

/** Title of a page with its main action on the right. */
export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** A table that scrolls sideways on a phone instead of breaking the page. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label="Table, scroll sideways for more">
      <table className="w-full text-left [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top">
        <thead className="bg-sheet">
          <tr>
            {head.map((h, i) => (
              <th key={h || i} scope="col" className="px-3 py-2.5 font-semibold whitespace-nowrap">
                {h || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/** A small action inside a table row. */
export function RowButton({ danger, ...rest }: React.ComponentProps<"button"> & { danger?: boolean }) {
  return <button type="button" {...rest} className={cx("-my-1.5 min-h-9 px-2 font-medium underline underline-offset-4", danger ? "text-bad" : "text-print")} />;
}

/** Loads one page of a list and shows the pager below it. */
export function Listing<T>({ path, filter = "", head, row, empty }: { path: string; filter?: string; head: string[]; row: (item: T) => ReactNode; empty: string }) {
  const [at, setAt] = useState({ filter, page: 1 });
  const page = at.filter === filter ? at.page : 1; // a new filter starts at page 1
  const query = useQuery({ queryKey: ["admin", path, filter, page], queryFn: () => api<List<T>>(`${path}?page=${page}${filter && `&${filter}`}`), placeholderData: keepPreviousData });
  return (
    <Load query={query}>
      {(list) =>
        list.total === 0 ? (
          <p className="py-8 text-soft">{empty}</p>
        ) : (
          <>
            <Table head={head}>{list.items.map(row)}</Table>
            <Pager page={list.page} size={list.size} total={list.total} onPage={(p) => setAt({ filter, page: p })} />
          </>
        )
      }
    </Load>
  );
}

/** Search runs when the form is sent, so typing does not load the list on every key. */
export function SearchBox({ label, onSearch }: { label: string; onSearch: (text: string) => void }) {
  return (
    <form
      role="search"
      className="flex min-w-60 flex-1 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(String(new FormData(e.currentTarget).get("q")).trim());
      }}
    >
      <input name="q" type="search" aria-label={label} placeholder={label} className="min-h-12 min-w-0 flex-1 rounded-lg border border-ink/30 px-3" />
      <Button type="submit" kind="quiet" aria-label="Search">
        <Search className="size-5" aria-hidden />
      </Button>
    </form>
  );
}

/** Sends a change and refreshes everything that is on the screen. */
export function useSave<T = unknown>(onDone?: (result: T) => void) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method = "PUT", body }: { path: string; method?: string; body?: unknown }) => api<T>(path, method, body),
    onSuccess: async (result) => {
      await cache.invalidateQueries();
      onDone?.(result);
    },
  });
}

/** All texts of a form by field name. */
export function readForm(e: FormEvent<HTMLFormElement>): Record<string, string> {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
}

/** An empty box means "no limit". */
export const orNull = (text: string) => (text.trim() === "" ? null : Number(text));

/** Asks before something is removed. */
export function ConfirmDelete({ what, path, note, onClose }: { what: string; path: string; note: string; onClose: () => void }) {
  const remove = useSave(onClose);
  return (
    <Dialog title={`Delete ${what}?`} onClose={onClose}>
      <p className="mb-4">{note}</p>
      <FormError error={remove.error} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button kind="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button kind="danger" busy={remove.isPending} onClick={() => remove.mutate({ path, method: "DELETE" })}>
          Delete
        </Button>
      </div>
    </Dialog>
  );
}

/** Buttons at the end of a form in a dialog. */
export function FormButtons({ busy, onCancel, save = "Save" }: { busy: boolean; onCancel: () => void; save?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button kind="quiet" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" busy={busy}>
        {save}
      </Button>
    </div>
  );
}
