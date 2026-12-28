"use client";
// The first admin page: totals, charts of the last 14 days, the way to a payment, partner sales.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { useMe } from "@/lib/session";
import type { Dashboard } from "@/lib/types";
import { Load, Loading } from "../ui";
import { day, PageHead, Table, taka } from "./parts";

// What the learner did, in the order in which it leads to a payment.
const steps: Record<string, string> = { signed_up: "Signed up", exam_finished: "Finished an exam", limit_reached: "Reached a Free limit", checkout_started: "Opened the checkout", paid: "Paid" };

/** The page. Only admins see it. */
export function Overview() {
  const router = useRouter();
  const editor = useMe().data?.role === "editor"; // editors have no access to money and users
  // editors go straight to the questions
  useEffect(() => {
    if (editor) router.replace("/admin/questions");
  }, [editor, router]);
  // `enabled` stops the request for editors, who may not read these numbers
  const query = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => api<Dashboard>("/admin/dashboard"), enabled: !editor });
  if (editor) return <Loading />;
  return (
    <>
      <PageHead title="Overview" />
      <Load query={query}>
        {({ totals: t, days, funnel, partners }) => (
          // grid-cols-1 keeps wide tables inside a narrow phone; they scroll on their own
          <div className="grid grid-cols-1 gap-10">
            {/* eight totals */}
            <dl className="box grid grid-cols-2 gap-x-6 gap-y-5 p-5 lg:grid-cols-4">
              <Total label="Users" value={t.users} />
              <Total label="Active Pro" value={t.active_pro} />
              <Total label="Revenue" value={taka(t.revenue_bdt)} />
              <Total label="Average score" value={`${Math.round(t.average_percent)}%`} />
              <Total label="Exams finished" value={t.exams_finished} />
              <Total label="Exams started today" value={t.exams_today} />
              <Total label="Questions" value={t.questions} />
              <Total label="Open reports" value={t.open_reports} href="/admin/reports" />
            </dl>
            {/* three small charts */}
            <section>
              <h2 className="mb-4">Last {days?.length ?? 0} days</h2>
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                <DayBars title="Sign-ups" days={days ?? []} value={(d) => d.sign_ups} />
                <DayBars title="Exams finished" days={days ?? []} value={(d) => d.exams} />
                <DayBars title="Revenue" days={days ?? []} value={(d) => d.revenue_bdt} format={taka} />
              </div>
            </section>
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
              {/* how many learners reach each step */}
              <section>
                <h2 className="mb-1">From sign-up to payment</h2>
                <p className="mb-4 text-soft">Each learner counts once per step.</p>
                <Funnel steps={funnel ?? []} />
              </section>
              {/* what each partner sold and earned */}
              <section>
                <h2 className="mb-4">Partner sales</h2>
                {partners?.length ? (
                  <Table head={["Partner", "Sales", "Revenue", "To pay out"]}>
                    {partners.map((p) => (
                      <tr key={p.code}>
                        <td>
                          {p.partner_name}
                          <span className="block text-sm text-soft">{p.code}</span>
                        </td>
                        <td className="tabular-nums">{p.sales}</td>
                        <td className="tabular-nums">{taka(p.revenue_bdt)}</td>
                        <td className="font-semibold tabular-nums">{taka(p.commission_bdt)}</td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <p className="text-soft">Create a partner code to see sales here.</p>
                )}
              </section>
            </div>
          </div>
        )}
      </Load>
    </>
  );
}

/** One total. With `href` it is a link. */
function Total({ label, value, href }: { label: string; value: string | number; href?: string }) {
  return (
    <div>
      <dd className="font-head text-4xl leading-tight font-extrabold tabular-nums">{href ? <Link href={href} className="underline decoration-edge underline-offset-4">{value}</Link> : value}</dd>
      <dt className="text-sm text-soft">{label}</dt>
    </div>
  );
}

/** One day of the charts. */
type Day = NonNullable<Dashboard["days"]>[number];

/** One column per day. Each measure has its own chart, because their sizes differ. */
function DayBars({ title, days, value, format = String }: { title: string; days: Day[]; value: (d: Day) => number; format?: (n: number) => string }) {
  // the highest column fills the chart; the 1 avoids a division by zero
  const most = Math.max(1, ...days.map(value));
  const total = days.reduce((sum, d) => sum + value(d), 0);
  return (
    <figure>
      <figcaption className="mb-2 flex justify-between gap-2">
        <span className="font-semibold">{title}</span>
        <span className="text-soft tabular-nums">{format(total)} in total</span>
      </figcaption>
      <ul className="flex h-32 items-end gap-0.5 border-b-3 border-edge">
        {days.map((d) => (
          <li key={d.date} tabIndex={0} aria-label={`${day(d.date)}: ${format(value(d))}`} className="group relative flex h-full flex-1 items-end">
            {/* at least 3 pixels high, so a small number is still visible */}
            <span className="w-full border-2 border-b-0 border-edge bg-done group-hover:bg-marker group-focus:bg-marker" style={{ height: value(d) ? `max(${(value(d) / most) * 100}%, 3px)` : 0 }} />
            {/* the exact number, on hover or keyboard focus */}
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 rounded bg-ink px-2.5 py-1 text-sm whitespace-nowrap text-card group-hover:block group-focus:block">
              <b>{format(value(d))}</b> {day(d.date)}
            </span>
          </li>
        ))}
      </ul>
      {days.length > 0 && (
        <p aria-hidden className="mt-1 flex justify-between text-sm text-soft">
          <span>{day(days[0].date)}</span>
          <span>{day(days[days.length - 1].date)}</span>
        </p>
      )}
    </figure>
  );
}

/** One bar per step, compared with the largest step. */
function Funnel({ steps: rows }: { steps: { name: string; users: number }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.users));
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex justify-between">
            <span>{steps[r.name] ?? r.name}</span>
            <span className="font-semibold tabular-nums">{r.users}</span>
          </div>
          <div aria-hidden className="bar mt-1 h-5">
            <div className="h-full bg-done" style={{ width: `${(r.users / most) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
