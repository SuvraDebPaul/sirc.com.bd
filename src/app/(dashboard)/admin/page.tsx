// src/app/(dashboard)/admin/page.tsx
// Overview: what needs attention today, recent activity, the order and quote pipeline,
// the latest orders and requests, and catalogue gaps worth fixing.

import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  FileText,
  ImageOff,
  Inbox,
  MessagesSquare,
  Package,
  PackageCheck,
  PackageX,
  PencilLine,
  Plus,
  ShoppingBag,
  Tags,
  TriangleAlert,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { ActivityChart } from "@/components/admin/activity-chart";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { StatusBadge } from "@/components/admin/ui";
import { formatAgo } from "@/lib/admin/format";
import { leadStatusName, orderStatusName } from "@/lib/admin/labels";
import { getNavCounts, getOverview } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  // The layout template only applies to child pages, so set the full title here
  title: { absolute: "Overview | SIRC back office" },
};

export default function AdminHome() {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminHomeView />
    </Suspense>
  );
}

const dhakaHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  hour: "numeric",
  hourCycle: "h23",
});
const dhakaDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

function greeting(now: Date) {
  const hour = Number(dhakaHour.format(now));
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

async function AdminHomeView() {
  const [o, counts] = await Promise.all([getOverview(), getNavCounts()]);
  const now = new Date();
  const firstName = o.staff.name.split(/\s+/)[0];

  const todo = [
    o.pendingOrders > 0 && {
      href: "/admin/orders?status=PENDING",
      text: plural(o.pendingOrders, "order to confirm", "orders to confirm"),
    },
    o.newLeads > 0 && {
      href: "/admin/leads?status=NEW",
      text: plural(o.newLeads, "new lead", "new leads"),
    },
    o.toShip > 0 && {
      href: "/admin/deliveries",
      text: plural(
        o.toShip,
        "confirmed order to deliver",
        "confirmed orders to deliver",
      ),
    },
    counts.inTransit > 0 && {
      href: "/admin/deliveries?status=DISPATCHED",
      text: plural(
        counts.inTransit,
        "delivery on the way: confirm when received",
        "deliveries on the way: confirm when received",
      ),
    },
    counts.acceptedQuotes > 0 && {
      href: "/admin/quotations?status=ACCEPTED",
      text: plural(
        counts.acceptedQuotes,
        "accepted quotation to invoice or deliver",
        "accepted quotations to invoice or deliver",
      ),
    },
    counts.overdueInvoices > 0 && {
      href: "/admin/invoices?status=OVERDUE",
      text: plural(
        counts.overdueInvoices,
        "overdue invoice to chase",
        "overdue invoices to chase",
      ),
    },
    counts.billsDue > 0 && {
      href: "/admin/purchases?status=UNPAID",
      text: plural(
        counts.billsDue,
        "supplier bill past its pay-by date",
        "supplier bills past their pay-by date",
      ),
    },
    counts.followUps > 0 && {
      href: "/admin/customers?status=due",
      text: plural(
        counts.followUps,
        "customer to follow up",
        "customers to follow up",
      ),
    },
  ].filter((t): t is { href: string; text: string } => Boolean(t));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* ------------------------------------------------ welcome */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-primary via-primary to-[oklch(0.36_0.13_26)] px-6 py-7 text-primary-foreground shadow-lg shadow-primary/20 sm:px-8">
        {/* faint measurement grid, echoing the storefront */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] bg-size-[28px_28px] opacity-[0.07] mask-[radial-gradient(ellipse_at_top_right,black_20%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-white/10 blur-3xl"
        />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary-foreground/75">
              {dhakaDate.format(now)}
            </p>
            <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              {greeting(now)}, {firstName}
            </h1>
            <p className="mt-2 text-sm text-primary-foreground/85">
              Today so far: {plural(o.ordersToday, "new order", "new orders")}{" "}
              and {plural(o.leadsToday, "lead", "leads")}.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {todo.length ? (
                todo.map((t) => (
                  <Link
                    key={t.href}
                    href={t.href}
                    className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium ring-1 ring-white/20 backdrop-blur-sm transition-colors ring-inset hover:bg-white/25"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-white"
                    />
                    {t.text}
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                ))
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium ring-1 ring-white/20 ring-inset">
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                  All caught up
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <QuickAction href="/admin/quotations/new" icon={Plus} primary>
              New quotation
            </QuickAction>
            <QuickAction href="/admin/products/new" icon={Package}>
              Add product
            </QuickAction>
            <QuickAction href="/admin/posts/new" icon={PencilLine}>
              Write article
            </QuickAction>
            <QuickAction href="/" icon={ArrowUpRight} external>
              View store
            </QuickAction>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ headline numbers */}
      <ul
        className={cn(
          "grid grid-cols-2 gap-3 sm:gap-4",
          o.revenue ? "xl:grid-cols-4" : "xl:grid-cols-3",
        )}
      >
        <Stat
          icon={FileText}
          label="New leads"
          value={o.newLeads}
          href="/admin/leads?status=NEW"
          hint="Waiting for a first reply"
          urgent={o.newLeads > 0}
        />
        <Stat
          icon={ShoppingBag}
          label="Orders to confirm"
          value={o.pendingOrders}
          href="/admin/orders?status=PENDING"
          hint="Call the customer to confirm"
          urgent={o.pendingOrders > 0}
        />
        <Stat
          icon={PackageCheck}
          label="Ready to deliver"
          value={o.toShip}
          href="/admin/deliveries"
          hint="Confirmed, make a delivery challan"
        />
        {o.revenue ? (
          <Stat
            icon={Banknote}
            label="Delivered this month"
            value={formatPrice(o.revenue.total)}
            href="/admin/orders?status=DELIVERED"
            hint={`${plural(o.revenue.orders, "order", "orders")} · by order date`}
          />
        ) : null}
      </ul>

      {/* ------------------------------------------------ activity + pipeline */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActivityChart data={o.daily} />
        </div>
        <Card title="Pipeline" subtitle="Everything on file, by status">
          <div className="space-y-6">
            <StatusBars
              heading="Orders"
              swatch="bg-[#257de0]"
              rows={o.ordersByStatus.map((r) => ({
                label: orderStatusName[r.status],
                count: r.count,
                href: `/admin/orders?status=${r.status}`,
              }))}
            />
            <StatusBars
              heading="Leads"
              swatch="bg-[#f47230]"
              rows={o.leadsByStatus.map((r) => ({
                label: leadStatusName[r.status],
                count: r.count,
                href: `/admin/leads?status=${r.status}`,
              }))}
            />
          </div>
        </Card>
      </div>

      {/* ------------------------------------------------ latest */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Latest orders"
          action={<MoreLink href="/admin/orders" />}
          flush
        >
          {o.recentOrders.length ? (
            <ul className="divide-y">
              {o.recentOrders.map((r) => (
                <Row
                  key={r.id}
                  href={`/admin/orders/${r.id}`}
                  name={r.name}
                  code={r.number}
                  when={formatAgo(r.createdAt, now.getTime())}
                  amount={formatPrice(r.total)}
                  badge={
                    <StatusBadge
                      status={r.status}
                      label={orderStatusName[r.status]}
                    />
                  }
                />
              ))}
            </ul>
          ) : (
            <Empty icon={ShoppingBag} text="No orders yet." />
          )}
        </Card>
        <Card
          title="Latest leads"
          action={<MoreLink href="/admin/leads" />}
          flush
        >
          {o.recentLeads.length ? (
            <ul className="divide-y">
              {o.recentLeads.map((r) => (
                <Row
                  key={r.id}
                  href={`/admin/leads/${r.id}`}
                  name={r.name}
                  sub={r.company}
                  code={r.reference}
                  when={formatAgo(r.createdAt, now.getTime())}
                  badge={
                    <StatusBadge
                      status={r.status}
                      label={leadStatusName[r.status]}
                    />
                  }
                />
              ))}
            </ul>
          ) : (
            <Empty icon={Inbox} text="No leads yet." />
          )}
        </Card>
      </div>

      {/* ------------------------------------------------ catalogue */}
      <Card
        title="Catalogue"
        subtitle={`${o.catalogue.total.toLocaleString("en-US")} products · ${o.catalogue.published.toLocaleString("en-US")} published`}
        action={<MoreLink href="/admin/products" label="All products" />}
      >
        <div className="mb-5">
          <div
            role="img"
            aria-label={`${o.catalogue.published} of ${o.catalogue.total} products are published`}
            className="flex h-2 overflow-hidden rounded-full bg-muted"
          >
            <span
              className="rounded-full bg-emerald-600"
              style={{
                width: `${o.catalogue.total ? (o.catalogue.published / o.catalogue.total) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Health
            icon={Package}
            label="Drafts"
            value={o.catalogue.drafts}
            href="/admin/products?status=DRAFT"
            hint="Not on the site yet"
          />
          <Health
            icon={ImageOff}
            label="Without photos"
            value={o.catalogue.noPhoto}
            href="/admin/products?need=photos"
            hint="Show a placeholder"
            warn
          />
          <Health
            icon={PackageX}
            label="Out of stock"
            value={o.catalogue.outOfStock}
            href="/admin/products?need=stock"
            hint="Can still be quoted"
          />
          <Health
            icon={Tags}
            label="Without a brand"
            value={o.catalogue.noBrand}
            href="/admin/products?need=brand"
            hint="Missing from brand pages"
            warn
          />
          <Health
            icon={MessagesSquare}
            label="Price on request"
            value={o.catalogue.onRequest}
            hint="Customers ask for a quote"
          />
        </ul>
      </Card>
    </div>
  );
}

/* ------------------------------------------------ pieces */

function QuickAction({
  href,
  icon: Icon,
  children,
  primary,
  external,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
  primary?: boolean;
  external?: boolean;
}) {
  const className = cn(
    "inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
    primary
      ? "bg-white text-primary shadow-sm hover:bg-white/90"
      : "bg-white/10 text-primary-foreground ring-1 ring-white/25 ring-inset hover:bg-white/20",
  );
  const content = (
    <>
      <Icon aria-hidden="true" className="size-4" />
      {children}
    </>
  );
  return external ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {content}
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

function Card({
  title,
  subtitle,
  action,
  flush,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  /** No body padding (lists run edge to edge). */
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-2xl border bg-background shadow-xs">
      <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {subtitle ? (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </header>
      <div className={cn("flex-1", flush ? "border-t" : "px-5 pb-5")}>
        {children}
      </div>
    </section>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  href,
  hint,
  urgent,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  href: string;
  hint: string;
  urgent?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-background p-4 shadow-xs sm:p-5 transition-all hover:-translate-y-0.5 hover:shadow-md",
          urgent
            ? "border-primary/30 hover:border-primary/50"
            : "hover:border-foreground/20",
        )}
      >
        {urgent ? (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-primary to-primary/40"
          />
        ) : null}
        <span className="flex items-start justify-between gap-3">
          <span
            className={cn(
              "grid size-10 place-items-center rounded-xl",
              urgent
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                : "bg-muted text-foreground/70",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
          {urgent ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              <span className="max-sm:sr-only">Needs action</span>
            </span>
          ) : (
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
            />
          )}
        </span>
        <span className="mt-4 text-sm font-medium text-muted-foreground">
          {label}
        </span>
        <span className="mt-0.5 font-heading text-3xl font-semibold tracking-tight">
          {value}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">{hint}</span>
      </Link>
    </li>
  );
}

/** One status per row: a thin bar sized against the largest, value printed at the tip. */
function StatusBars({
  heading,
  swatch,
  rows,
}: {
  heading: string;
  swatch: string;
  rows: { label: string; count: number; href: string }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((n, r) => n + r.count, 0);
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
        <span
          aria-hidden="true"
          className={cn("size-2.5 rounded-[3px]", swatch)}
        />
        {heading}
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {total} total
        </span>
      </h3>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label}>
            <Link
              href={r.href}
              className="group grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted/60"
            >
              <span className="truncate text-muted-foreground group-hover:text-foreground">
                {r.label}
              </span>
              <span className="h-2 rounded-full bg-muted">
                {r.count ? (
                  <span
                    className={cn("block h-full min-w-2 rounded-full", swatch)}
                    style={{ width: `${(r.count / max) * 100}%` }}
                  />
                ) : null}
              </span>
              <span className="text-right font-medium tabular-nums">
                {r.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Row({
  href,
  name,
  sub,
  code,
  when,
  amount,
  badge,
}: {
  href: string;
  name: string;
  sub?: string | null;
  code: string;
  when: string;
  amount?: string;
  badge: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/40"
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-foreground/70"
        >
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {name}
            {sub ? (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {sub}
              </span>
            ) : null}
          </span>
          <span className="block text-xs text-muted-foreground">
            <span className="font-mono">{code}</span> · {when}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {amount ? (
            <span className="text-sm font-semibold tabular-nums">{amount}</span>
          ) : null}
          {badge}
        </span>
      </Link>
    </li>
  );
}

function Health({
  icon: Icon,
  label,
  value,
  hint,
  href,
  warn,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint: string;
  href?: string;
  /** Shows a warning icon while the number is above zero. */
  warn?: boolean;
}) {
  const flagged = warn && value > 0;
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "grid size-8 place-items-center rounded-lg",
            flagged
              ? "bg-amber-100 text-amber-700"
              : "bg-muted text-foreground/60",
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
        </span>
        {flagged ? (
          <TriangleAlert
            aria-label="Needs attention"
            className="size-4 text-amber-600"
          />
        ) : warn ? (
          <CheckCircle2
            aria-label="All good"
            className="size-4 text-emerald-600"
          />
        ) : null}
      </span>
      <span className="mt-3 block font-heading text-2xl font-semibold tracking-tight">
        {value.toLocaleString("en-US")}
      </span>
      <span className="block text-sm font-medium">{label}</span>
      <span className="block text-xs text-muted-foreground">{hint}</span>
    </>
  );
  const box = "block h-full rounded-xl border p-4";
  return (
    <li>
      {href ? (
        <Link
          href={href}
          className={cn(
            box,
            "transition-colors hover:border-foreground/20 hover:bg-muted/30",
          )}
        >
          {body}
        </Link>
      ) : (
        <div className={cn(box, "bg-muted/20")}>{body}</div>
      )}
    </li>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-full bg-muted">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      {text}
    </div>
  );
}

function MoreLink({
  href,
  label = "View all",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
    >
      {label}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}
