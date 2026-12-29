// src/components/admin/overview/money-figures.tsx
// The top of the overview: this month's sales and money, and the deals under way.

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { SalesTarget } from "@/components/admin/overview/sales-target";
import { heroCard } from "@/components/admin/shared/styles";
import type { MoneyOverview } from "@/lib/admin/overview/money-overview";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  Card,
  Change,
  Figure,
  Meter,
  MonthBars,
  many,
  money,
  type Overview,
  overlay,
} from "./parts";

export function MoneyFigures({ m }: { m: MoneyOverview }) {
  const last = `${Number(m.before.from.slice(8))}–${formatDay(m.before.to).replace(/ \d{4}$/, "")}`;
  const against = (v: { now: number; before: number }, dark?: boolean) =>
    v.before > 0 ? (
      <>
        <Change {...v} dark={dark} />
        <span>
          {v.now === v.before ? "Same as" : "vs"} {last}
        </span>
      </>
    ) : (
      <span>Nothing on {last}</span>
    );
  const received = Math.max(1, m.received.now, m.received.before);
  return (
    <div className="grid gap-5 sm:grid-cols-3 min-[87.5rem]:grid-cols-[minmax(0,1.9fr)_repeat(3,minmax(0,1fr))]">
      <section
        aria-label="Sales this month"
        className={cn(
          heroCard,
          "relative flex min-w-0 flex-col overflow-hidden p-5 sm:col-span-3 sm:p-6 min-[87.5rem]:col-span-1",
        )}
      >
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground/80">
              <Link
                href="/admin/reports/sales?period=this-month"
                className="rounded underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sales this month
              </Link>
            </p>
            <p className="mt-2 font-heading text-4xl font-semibold tracking-tight whitespace-nowrap tabular-nums">
              {money(m.sales.now)}
            </p>
            <p className="mt-2.5 flex min-h-5.5 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-foreground/75">
              {against(m.sales, true)}
            </p>
          </div>
          <MonthBars
            values={m.chart.map((c) => c.sales)}
            className="h-20 w-2/5 max-w-60 max-sm:hidden"
            now="bg-white"
            past="bg-white/25"
          />
        </div>
        <div className="mt-auto pt-6">
          <SalesTarget sales={m.sales.now} target={m.target} today={m.today} />
        </div>
      </section>

      <Figure
        label="Profit this month"
        value={money(m.profit.now)}
        href="/admin/reports/profit?period=this-month"
        bad={m.profit.now < 0}
        note={
          m.profit.unknown ? (
            <span className="font-medium text-amber-700">
              Some costs are missing
            </span>
          ) : m.profit.margin === null ? (
            <span>No sales yet this month</span>
          ) : (
            <span>
              <span className="font-semibold text-foreground tabular-nums">
                {m.profit.margin.toFixed(1)}%
              </span>{" "}
              of sales
            </span>
          )
        }
      >
        <MonthBars
          values={m.chart.map((c) => c.profit)}
          className="h-[4.75rem]"
          now="bg-[#f47230]"
          past="bg-[#f47230]/25"
        />
      </Figure>
      <Figure
        label="Received this month"
        value={money(m.received.now)}
        href="/admin/payments"
        note={against(m.received)}
      >
        <dl className="space-y-3">
          <Meter
            label="This month"
            value={m.received.now}
            share={m.received.now / received}
            colour="bg-emerald-600"
          />
          <Meter
            label={last}
            value={m.received.before}
            share={m.received.before / received}
            colour="bg-emerald-600/30"
          />
        </dl>
      </Figure>
      <Figure
        label="Customers owe you"
        value={money(m.owed.total)}
        href="/admin/reports/receivables"
        note={
          <span>
            {m.owed.total
              ? `From ${many(m.owed.customers, "customer")}`
              : "Everything is paid"}
          </span>
        }
      >
        <dl className="space-y-3">
          <Meter
            label="Overdue"
            value={m.owed.late}
            share={m.owed.total ? m.owed.late / m.owed.total : 0}
            colour="bg-destructive"
            bad={m.owed.late > 0}
          />
          <Meter
            label="Not due yet"
            value={m.owed.total - m.owed.late}
            share={m.owed.total ? 1 - m.owed.late / m.owed.total : 0}
            colour="bg-foreground/25"
          />
        </dl>
      </Figure>
    </div>
  );
}

/** Lead to payment, left to right: how much is waiting at each stage. */
export function DealPipeline({ p }: { p: Overview["pipeline"] }) {
  const stages: {
    href: string;
    label: string;
    count: number;
    value?: number | null;
    /** What someone has to do here; null when nothing. */
    next: string | null;
    calm: string;
  }[] = [
    {
      href: "/admin/leads",
      label: "Open leads",
      count: p.leads,
      next: p.newLeads ? `${p.newLeads} to answer` : null,
      calm: "All answered",
    },
    {
      href: "/admin/quotations?status=SENT",
      label: "Quotations out",
      count: p.quotations,
      value: p.quoted,
      next: p.accepted ? `${p.accepted} accepted` : null,
      calm: "Waiting for answers",
    },
    {
      href: "/admin/orders",
      label: "Orders in hand",
      count: p.orders,
      value: p.ordered,
      next: p.pending ? `${p.pending} to confirm` : null,
      calm: "All confirmed",
    },
    {
      href: "/admin/deliveries",
      label: "On the way",
      count: p.onTheWay,
      next: p.toShip ? `${p.toShip} to dispatch` : null,
      calm: "Nothing to dispatch",
    },
    {
      href: "/admin/invoices",
      label: "Unpaid invoices",
      count: p.invoices,
      value: p.unpaid,
      next: null,
      calm: p.invoices ? "Waiting for payment" : "All paid",
    },
  ];
  return (
    <Card title="Deals in progress" note="From first contact to payment">
      <ol className="grid grid-cols-2 gap-2 px-3 pb-3 sm:grid-cols-3 lg:grid-cols-5">
        {stages.map((s, i) => (
          <li
            key={s.href}
            className="relative flex min-w-0 flex-col rounded-xl bg-[#f7f5f5] p-4 transition-colors max-lg:last:col-span-2 hover:bg-[#f1eded]"
          >
            {i ? (
              // Joins two stages, over the gap between them
              <span
                aria-hidden="true"
                className="absolute top-1/2 -left-1 z-10 hidden size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background text-muted-foreground shadow-sm ring-1 ring-foreground/[0.06] lg:grid"
              >
                <ChevronRight className="size-3.5" />
              </span>
            ) : null}
            <p className="text-[13px] font-medium text-muted-foreground">
              <Link href={s.href} className={overlay}>
                {s.label}
              </Link>
            </p>
            <p className="mt-1.5 mb-3 flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn(
                  "font-heading text-2xl font-semibold tabular-nums",
                  !s.count && "text-muted-foreground/70",
                )}
              >
                {s.count}
              </span>
              {s.count && s.value ? (
                <span className="text-sm text-muted-foreground tabular-nums">
                  {money(s.value)}
                </span>
              ) : null}
            </p>
            <p
              className={cn(
                "mt-auto flex min-h-6 items-center text-[13px] text-muted-foreground",
                s.next &&
                  "w-fit rounded-full bg-primary/[0.09] px-2.5 text-xs font-semibold text-primary",
              )}
            >
              {s.next ?? s.calm}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
