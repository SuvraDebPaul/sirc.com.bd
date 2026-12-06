// src/app/(dashboard)/admin/page.tsx
// Overview: what needs attention today, plus the latest orders and requests.

import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Banknote,
  FileText,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { formatAgo } from "@/lib/admin/format";
import { leadStatusName, orderStatusName } from "@/lib/admin/labels";
import { getOverview } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";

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

async function AdminHomeView() {
  const o = await getOverview();
  const now = Date.now();
  const firstName = o.staff.name.split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={`Hello, ${firstName}`}
        description={`Today: ${o.ordersToday} new ${o.ordersToday === 1 ? "order" : "orders"} and ${o.leadsToday} new ${o.leadsToday === 1 ? "request" : "requests"}.`}
      />

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={FileText}
          label="New quote requests"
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
          label="Ready to ship"
          value={o.toShip}
          href="/admin/orders?status=CONFIRMED"
          hint="Confirmed, not yet shipped"
        />
        {o.revenue ? (
          <Stat
            icon={Banknote}
            label="Delivered this month"
            value={formatPrice(o.revenue.total)}
            href="/admin/orders?status=DELIVERED"
            hint={`${o.revenue.orders} ${o.revenue.orders === 1 ? "order" : "orders"} · by order date`}
          />
        ) : null}
      </ul>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel
          title="Latest orders"
          actions={<MoreLink href="/admin/orders" />}
          bodyClassName="p-0"
        >
          {o.recentOrders.length ? (
            <ul className="divide-y">
              {o.recentOrders.map((r) => (
                <Row
                  key={r.id}
                  href={`/admin/orders/${r.id}`}
                  code={r.number}
                  name={r.name}
                  meta={`${formatPrice(r.total)} · ${formatAgo(r.createdAt, now)}`}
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
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No orders yet.
            </p>
          )}
        </Panel>
        <Panel
          title="Latest quote requests"
          actions={<MoreLink href="/admin/leads" />}
          bodyClassName="p-0"
        >
          {o.recentLeads.length ? (
            <ul className="divide-y">
              {o.recentLeads.map((r) => (
                <Row
                  key={r.id}
                  href={`/admin/leads/${r.id}`}
                  code={r.reference}
                  name={r.company ? `${r.name}, ${r.company}` : r.name}
                  meta={formatAgo(r.createdAt, now)}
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
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No requests yet.
            </p>
          )}
        </Panel>
      </div>
    </div>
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
        className="flex h-full flex-col rounded-2xl border bg-background p-5 shadow-xs transition-colors hover:border-primary/40"
      >
        <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {label}
          <span
            className={
              urgent
                ? "grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"
                : "grid size-8 place-items-center rounded-lg bg-muted"
            }
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        </span>
        <span className="mt-2 font-heading text-3xl font-semibold tabular-nums">
          {value}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">{hint}</span>
      </Link>
    </li>
  );
}

function Row({
  href,
  code,
  name,
  meta,
  badge,
}: {
  href: string;
  code: string;
  name: string;
  meta: string;
  badge: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block text-xs text-muted-foreground">
            <span className="font-mono">{code}</span> · {meta}
          </span>
        </span>
        {badge}
      </Link>
    </li>
  );
}

function MoreLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
    >
      View all
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}
