// src/components/admin/overview.tsx
// The sections of the overview page. They only draw what they're given; the page loads it.
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { adminSection } from "@/config/admin-nav";
import type { MoneyOverview } from "@/lib/admin/overview";
import type { getCatalogueHealth, getOverview } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/quotations/dates";
import type { Todo, TodoGroupKey, TodoTone } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { SalesTarget } from "./sales-target";
import { panel } from "./styles";

type Overview = Awaited<ReturnType<typeof getOverview>>;

const money = (n: number) => `${n < 0 ? "−" : ""}${formatPrice(Math.abs(n))}`;
const many = (n: number, one: string, more = `${one}s`) =>
  `${n} ${n === 1 ? one : more}`;

export function Card({
  title,
  note,
  action,
  children,
  className,
}: {
  title: ReactNode;
  note?: ReactNode;
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(panel, "flex min-w-0 flex-col", className)}>
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {note ? (
            <p className="text-sm text-muted-foreground">{note}</p>
          ) : null}
        </div>
        {action ? (
          <Link
            href={action.href}
            className="group/more -mr-2 inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:bg-primary/[0.06] hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            {action.label}
            <ArrowRight
              className="size-3.5 transition-transform group-hover/more:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/* ------------------------------------------------------- this month's money */

/** Up or down on the same days of last month. */
function Change({
  now,
  before,
  dark,
}: {
  now: number;
  before: number;
  dark?: boolean;
}) {
  if (before <= 0 || now === before) return null;
  const up = now > before;
  const by = Math.round((Math.abs(now - before) / before) * 100);
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex h-5.5 items-center gap-0.5 rounded-full pr-2 pl-1.5 text-xs font-semibold tabular-nums",
        dark
          ? up
            ? "bg-emerald-400/15 text-emerald-300"
            : "bg-destructive/15 text-destructive"
          : up
            ? "bg-emerald-600/10 text-emerald-700"
            : "bg-destructive/[0.08] text-destructive",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{up ? "Up" : "Down"} </span>
      {by > 999 ? "999%+" : `${by}%`}
    </span>
  );
}

/** Twelve months as small bars, this month picked out; losses hang below the line. */
function MonthBars({
  values,
  className,
  now,
  past,
}: {
  values: number[];
  className?: string;
  /** Colour of this month's bar, and of the others. */
  now: string;
  past: string;
}) {
  const top = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = top - low || 1;
  return (
    <span aria-hidden="true" className={cn("flex gap-[3px]", className)}>
      {values.map((v, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: twelve fixed places
          key={i}
          className="relative flex-1"
        >
          <span
            className={cn(
              "absolute inset-x-0 rounded-[2px]",
              i === values.length - 1 ? now : past,
            )}
            style={{
              top: `${((top - Math.max(0, v)) / span) * 100}%`,
              height: `${(Math.abs(v) / span) * 100}%`,
              minHeight: 2,
            }}
          />
        </span>
      ))}
    </span>
  );
}

/** A small bar with what it stands for and how much. */
function Meter({
  label,
  value,
  share,
  colour,
  bad,
}: {
  label: string;
  value: number;
  /** 0 to 1. */
  share: number;
  colour: string;
  bad?: boolean;
}) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span aria-hidden="true">{label}</span>
          <span
            className={cn(
              "tabular-nums",
              bad && "font-semibold text-destructive",
            )}
          >
            {money(value)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <span
            className={cn("block h-full rounded-full", colour)}
            style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }}
          />
        </span>
      </dd>
    </div>
  );
}

const overlay =
  "outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";

function Figure({
  label,
  value,
  href,
  bad,
  note,
  children,
}: {
  label: string;
  value: string;
  href: string;
  bad?: boolean;
  note: ReactNode;
  /** A small picture of the number, at the bottom. */
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        panel,
        "relative flex min-w-0 flex-col p-5 transition-shadow hover:shadow-[0_1px_2px_rgb(45_15_12/0.06),0_16px_34px_-14px_rgb(45_15_12/0.24)]",
      )}
    >
      <p className="text-sm font-medium text-muted-foreground">
        <Link href={href} className={overlay}>
          {label}
        </Link>
      </p>
      <p
        className={cn(
          "mt-2 font-heading text-[1.625rem] leading-8 font-semibold tracking-tight whitespace-nowrap tabular-nums",
          bad && "text-destructive",
        )}
      >
        {value}
      </p>
      <p className="mt-2 flex min-h-5.5 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground">
        {note}
      </p>
      <div className="mt-auto pt-5">{children}</div>
    </section>
  );
}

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
        className="admin-dark relative flex min-w-0 flex-col overflow-hidden rounded-[1.125rem] bg-[radial-gradient(28rem_18rem_at_100%_0%,oklch(0.5_0.17_27),transparent),linear-gradient(135deg,oklch(0.3_0.085_24),oklch(0.21_0.03_22))] p-5 shadow-[0_18px_36px_-18px_rgb(80_15_10/0.6)] sm:col-span-3 sm:p-6 min-[87.5rem]:col-span-1"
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

/* --------------------------------------------------- the deals, by stage */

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

/* ------------------------------------------------------------- what's due */

const sectionOf: Record<TodoGroupKey, string> = {
  CUSTOMER: "/admin/customers",
  ORDER: "/admin/orders",
  LEAD: "/admin/leads",
  QUOTATION: "/admin/quotations",
  INVOICE: "/admin/invoices",
  BILL: "/admin/purchases",
  STOCK: "/admin/stock",
};
const rank: Record<TodoTone, number> = { red: 0, amber: 1, gray: 2 };
const toneText: Record<TodoTone, string> = {
  red: "text-destructive",
  amber: "text-amber-700",
  gray: "text-muted-foreground",
};

export function Attention({ todo, show = 6 }: { todo: Todo; show?: number }) {
  // The most pressing first, then the oldest
  const items = todo.groups
    .flatMap((g) => g.items)
    .sort(
      (a, b) =>
        rank[a.reason.tone] - rank[b.reason.tone] ||
        a.reason.day.localeCompare(b.reason.day),
    );
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Needs attention
          {items.length ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary/10 px-1.5 font-sans text-xs font-semibold text-primary tabular-nums">
              {items.length}
            </span>
          ) : null}
        </span>
      }
      action={{ href: "/admin/todo", label: "To do" }}
      className="h-full"
    >
      {items.length ? (
        <ul className="flex-1 px-2 pb-2">
          {items.slice(0, show).map((i) => {
            const Icon = adminSection(sectionOf[i.kind])?.icon;
            return (
              <li key={`${i.kind}${i.id}`}>
                <Link
                  href={i.href}
                  className="flex items-start gap-3 rounded-xl px-3 py-2.5 outline-none transition-colors hover:bg-[#f7f5f5] focus-visible:bg-[#f1eded]"
                >
                  {Icon ? (
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        toneText[i.reason.tone],
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {i.title}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-[13px]",
                        toneText[i.reason.tone],
                      )}
                    >
                      {i.reason.text}
                    </span>
                  </span>
                  {i.amount ? (
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {i.amount}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          <CheckCircle2
            className="size-6 text-emerald-600"
            aria-hidden="true"
          />
          All caught up.
        </div>
      )}
      {items.length > show ? (
        <Link
          href="/admin/todo"
          className="border-t border-border/60 px-5 py-2.5 text-center text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:text-primary"
        >
          {items.length - show} more
        </Link>
      ) : null}
    </Card>
  );
}

/* ----------------------------------------------------------- latest records */

export function Latest({
  title,
  href,
  empty,
  rows,
}: {
  title: string;
  href: string;
  empty: string;
  rows: {
    href: string;
    name: string;
    code: string;
    when: string;
    amount?: string;
    badge: ReactNode;
  }[];
}) {
  return (
    <Card title={title} action={{ href, label: "View all" }}>
      {rows.length ? (
        <ul className="px-2 pb-2">
          {rows.map((r) => (
            <li key={r.href}>
              <Link
                href={r.href}
                className="flex items-center gap-4 rounded-xl px-3 py-2.5 outline-none transition-colors hover:bg-[#f7f5f5] focus-visible:bg-[#f1eded]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {r.name}
                  </span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {r.code} · {r.when}
                  </span>
                </span>
                {r.amount ? (
                  <span className="text-sm font-medium tabular-nums">
                    {r.amount}
                  </span>
                ) : null}
                {r.badge}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------- cash and debts */

export function MoneyToday({
  m,
  show = 4,
}: {
  m: MoneyOverview;
  show?: number;
}) {
  const { accounts, owed, owing } = m;
  const debts = [
    {
      label: "Customers owe you",
      href: "/admin/reports/receivables",
      ...owed,
    },
    {
      label: "You owe suppliers",
      href: "/admin/reports/payables",
      ...owing,
    },
  ];
  const most = Math.max(1, owed.total, owing.total);
  return (
    <Card
      title="Money today"
      action={{ href: "/admin/money", label: "Accounts" }}
    >
      <div className="flex flex-1 flex-col gap-5 border-t border-border/60 px-5 py-4">
        {accounts.started ? (
          <div>
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">In accounts</span>
              <span className="font-heading text-xl font-semibold tabular-nums">
                {money(accounts.total)}
              </span>
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {accounts.rows.slice(0, show).map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/admin/money/${a.id}`}
                    className="flex justify-between gap-3 rounded outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <span className="truncate">{a.name}</span>
                    <span className="tabular-nums">{money(a.balance)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            <Link
              href="/admin/money/start"
              className="font-medium text-primary hover:underline"
            >
              Enter your opening balances
            </Link>{" "}
            to see what&apos;s in each account.
          </p>
        )}
        <ul className="space-y-3 border-t border-border/60 pt-4 text-sm">
          {debts.map((d) => (
            <li key={d.label}>
              <Link
                href={d.href}
                className="group block rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <span className="flex justify-between gap-3">
                  <span className="group-hover:text-primary">{d.label}</span>
                  <span className="font-medium tabular-nums">
                    {money(d.total)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className="bg-destructive"
                    style={{ width: `${(d.late / most) * 100}%` }}
                  />
                  <span
                    className="bg-foreground/25"
                    style={{ width: `${((d.total - d.late) / most) * 100}%` }}
                  />
                </span>
                <span className="mt-1 block text-[13px] text-muted-foreground">
                  {d.late
                    ? `${money(d.late)} overdue`
                    : d.total
                      ? "None overdue"
                      : "Nothing open"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* ------------------------------------------------- money in the next 30 days */

const shortDay = (day: string) => formatDay(day).replace(/ \d{4}$/, "");

export function MoneyExpected({ m }: { m: MoneyOverview }) {
  const { late, rows, undated, inAccounts } = m.expected;
  const most = Math.max(
    1,
    late.in,
    late.out,
    ...rows.flatMap((r) => [r.in, r.out]),
  );
  const quiet =
    !late.in && !late.out && !undated && rows.every((r) => !r.in && !r.out);
  const lowest = rows.reduce<(typeof rows)[number] | null>(
    (low, r) =>
      r.left !== null &&
      r.left < 0 &&
      (low === null || r.left < (low.left ?? 0))
        ? r
        : low,
    null,
  );
  const amount = (n: number, bar: string) => (
    <td className="w-1/4 px-2 py-2.5 align-top sm:px-3">
      <span
        className={cn("block tabular-nums", !n && "text-muted-foreground/60")}
      >
        {n ? money(n) : "—"}
      </span>
      <span
        aria-hidden="true"
        className={cn("mt-1 block h-1.5 rounded-full", n > 0 && bar)}
        style={{ width: `${(n / most) * 100}%`, minWidth: n > 0 ? 4 : 0 }}
      />
    </td>
  );
  return (
    <Card
      title="Money expected"
      note="Next 30 days, by due date"
      action={{ href: "/admin/reports/receivables", label: "Who owes you" }}
      className="h-full"
    >
      {quiet ? (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          Nothing falls due in the next 30 days.
        </p>
      ) : (
        <>
          <table className="w-full border-t border-border/60 text-sm">
            <thead>
              <tr className="text-left text-[13px] text-muted-foreground [&>th]:px-2 [&>th]:pt-3 [&>th]:pb-1 [&>th]:font-medium sm:[&>th]:px-3">
                <th scope="col" className="pl-5!">
                  Due
                </th>
                <th scope="col">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[#257de0]"
                  />
                  Coming in
                </th>
                <th scope="col">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[#f47230]"
                  />
                  Going out
                </th>
                {inAccounts === null ? null : (
                  <th scope="col" className="pr-5! text-right">
                    Then in accounts
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {late.in || late.out ? (
                <tr>
                  <th
                    scope="row"
                    className="py-2.5 pl-5 text-left align-top font-medium text-destructive"
                  >
                    Overdue
                  </th>
                  {amount(late.in, "bg-[#257de0]/45")}
                  {amount(late.out, "bg-[#f47230]")}
                  {inAccounts === null ? null : (
                    <td className="py-2.5 pr-5 pl-2 text-right align-top whitespace-nowrap tabular-nums">
                      {money(inAccounts - late.out)}
                    </td>
                  )}
                </tr>
              ) : null}
              {rows.map((r) => (
                <tr key={r.from}>
                  <th
                    scope="row"
                    className="py-2.5 pl-5 text-left align-top font-medium"
                  >
                    <span className="whitespace-nowrap">
                      {shortDay(r.from)} –
                    </span>{" "}
                    <span className="whitespace-nowrap">{shortDay(r.to)}</span>
                  </th>
                  {amount(r.in, "bg-[#257de0]")}
                  {amount(r.out, "bg-[#f47230]")}
                  {r.left === null ? null : (
                    <td
                      className={cn(
                        "py-2.5 pr-5 pl-2 text-right align-top font-medium whitespace-nowrap tabular-nums",
                        r.left < 0 && "text-destructive",
                      )}
                    >
                      {money(r.left)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-auto space-y-1 border-t border-border/60 px-5 py-3 text-[13px] text-muted-foreground">
            {lowest ? (
              <p className="font-medium text-destructive">
                You could be {money(-(lowest.left ?? 0))} short by{" "}
                {shortDay(lowest.to)}.
              </p>
            ) : null}
            <p>
              Only invoices and bills already entered.
              {late.in && inAccounts !== null
                ? " Overdue customer money isn’t added to the accounts until it arrives."
                : ""}
              {undated ? ` ${money(undated)} of bills have no due date.` : ""}
            </p>
          </div>
        </>
      )}
    </Card>
  );
}

/* -------------------------------------------------------- how quotations end */

export function QuotationSuccess({ r }: { r: Overview["results"] }) {
  const parts = [
    { label: "Won", ...r.won, colour: "bg-emerald-600" },
    { label: "Lost", ...r.lost, colour: "bg-destructive" },
    { label: "Expired, no answer", ...r.silent, colour: "bg-amber-500" },
    { label: "Still waiting", ...r.waiting, colour: "bg-foreground/25" },
  ];
  const days = r.days === null ? null : Math.round(r.days);
  return (
    <Card
      title="Quotation success"
      note="Last 6 months"
      action={{ href: "/admin/quotations", label: "Quotations" }}
      className="h-full"
    >
      {r.total ? (
        <div className="flex flex-1 flex-col border-t border-border/60 px-5 py-4">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-[1.75rem] leading-9 font-semibold tracking-tight tabular-nums">
              {r.rate === null ? "—" : `${Math.round(r.rate)}%`}
            </span>
            <span className="text-sm text-muted-foreground">
              {r.rate === null
                ? "No answers yet"
                : `won of ${many(r.answered, "answered quotation")}`}
            </span>
          </p>
          <span
            aria-hidden="true"
            className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          >
            {parts.map((p) =>
              p.count ? (
                <span
                  key={p.label}
                  className={p.colour}
                  style={{ flexGrow: p.count, flexBasis: 0 }}
                />
              ) : null,
            )}
          </span>
          <ul className="mt-4 space-y-2.5 text-sm">
            {parts.map((p) => (
              <li key={p.label} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn("size-2.5 rounded-[3px]", p.colour)}
                />
                <span className="flex-1">{p.label}</span>
                {p.value ? (
                  <span className="text-muted-foreground tabular-nums">
                    {money(p.value)}
                  </span>
                ) : null}
                <span className="min-w-6 text-right font-semibold tabular-nums">
                  {p.count}
                </span>
              </li>
            ))}
          </ul>
          {days === null ? null : (
            <p className="mt-auto pt-4 text-[13px] text-muted-foreground">
              {days < 1
                ? "Customers usually answer the same day."
                : `Customers take ${many(days, "day")} to answer on average.`}
            </p>
          )}
        </div>
      ) : (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          No quotations sent in the last 6 months.
        </p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------ biggest by sales */

export function TopList({
  title,
  unit,
  rows,
  range,
}: {
  title: string;
  /** What `count` counts: "invoice", "unit". */
  unit: string;
  rows: MoneyOverview["topCustomers"] | MoneyOverview["topProducts"];
  range: MoneyOverview["range"];
}) {
  const most = Math.max(1, ...rows.map((r) => r.sales));
  return (
    <Card
      title={title}
      note="By sales, last 12 months"
      action={{
        href: `/admin/reports/sales?period=custom&from=${range.from}&to=${range.to}`,
        label: "Report",
      }}
      className="h-full"
    >
      {rows.length ? (
        <ol className="flex-1 space-y-3.5 border-t border-border/60 px-5 py-4 text-sm">
          {rows.map((r) => (
            <li key={r.key}>
              <span className="flex items-baseline justify-between gap-3">
                {r.href ? (
                  <Link
                    href={r.href}
                    title={r.name}
                    className="min-w-0 truncate rounded font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    {r.name}
                  </Link>
                ) : (
                  <span title={r.name} className="min-w-0 truncate font-medium">
                    {r.name}
                  </span>
                )}
                <span className="font-medium tabular-nums">
                  {money(r.sales)}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <span
                  className="block h-full rounded-full bg-[#257de0]"
                  style={{ width: `${(r.sales / most) * 100}%` }}
                />
              </span>
              <span className="mt-1 flex justify-between gap-3 text-[13px] text-muted-foreground tabular-nums">
                <span>{many(r.count, unit)}</span>
                <span>
                  {r.profit === null
                    ? "Cost not known"
                    : `${money(Math.abs(r.profit))} ${r.profit < 0 ? "loss" : "profit"}`}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="grid flex-1 place-content-center border-t border-border/60 px-5 py-10 text-center text-sm text-muted-foreground">
          No sales in the last 12 months.
        </p>
      )}
    </Card>
  );
}

/* --------------------------------------------------------------- catalogue */

/** At the top of the products page: how many are live, and what's missing. */
export function Catalogue({
  c,
}: {
  c: Awaited<ReturnType<typeof getCatalogueHealth>>;
}) {
  const gaps = [
    {
      label: "without photos",
      n: c.noPhoto,
      href: "/admin/products?need=photos",
    },
    {
      label: "without a brand",
      n: c.noBrand,
      href: "/admin/products?need=brand",
    },
    {
      label: "out of stock",
      n: c.outOfStock,
      href: "/admin/products?need=stock",
    },
    { label: "drafts", n: c.drafts, href: "/admin/products?status=DRAFT" },
  ];
  const share = c.total ? (c.published / c.total) * 100 : 0;
  return (
    <section
      aria-label="Catalogue"
      className={cn(
        panel,
        "flex flex-col gap-x-8 gap-y-4 px-5 py-4 lg:flex-row lg:items-center",
      )}
    >
      <div className="min-w-56 flex-1">
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-heading font-semibold">
            Products on the website
          </span>
          <span className="text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">
              {c.published.toLocaleString("en-US")}
            </span>{" "}
            of {c.total.toLocaleString("en-US")}
          </span>
        </p>
        <span
          aria-hidden="true"
          className="mt-2 block h-2 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-emerald-600"
            style={{ width: `${share}%` }}
          />
        </span>
      </div>
      <ul className="flex flex-wrap gap-2 text-sm">
        {gaps.map((g) => (
          <li key={g.label}>
            <Link
              href={g.href}
              className="flex h-9 items-center gap-1.5 rounded-lg border px-3 text-muted-foreground outline-none transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <span className="font-semibold text-foreground tabular-nums">
                {g.n.toLocaleString("en-US")}
              </span>
              {g.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ----------------------------------------------------------------- loading */

export const Loading = ({ className }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={cn(
      panel,
      "h-full animate-pulse bg-muted/50 motion-reduce:animate-none",
      className,
    )}
  />
);
