// src/app/(dashboard)/admin/deliveries/page.tsx
// Delivery challans, newest first, with the sales orders still waiting to go out on top.

import { Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { card, primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { listDeliveries } from "@/lib/admin/deliveries";
import { formatAgo } from "@/lib/admin/format";
import { deliveryStatuses, deliveryStatusName } from "@/lib/admin/labels";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Deliveries" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function DeliveriesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <DeliveriesView {...props} />
    </Suspense>
  );
}

async function DeliveriesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listDeliveries({
    status: one(sp.status),
    q,
    page: one(sp.page),
  });
  const allCount = Object.values(data.counts).reduce((a, b) => a + (b ?? 0), 0);
  const now = Date.now();

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Challan deleted.</p> : null}
      <PageHeader
        section="/admin/deliveries"
        title="Deliveries"
        description="Delivery challans against sales orders: what went out, when, and who received it."
      />

      {data.waiting.length ? (
        <section
          aria-label="Waiting for delivery"
          className={cn(card, "mb-6 overflow-hidden")}
        >
          <h2 className="border-b bg-muted/30 px-5 py-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Orders waiting for delivery
          </h2>
          <ul className="divide-y">
            {data.waiting.map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm"
              >
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="font-mono text-[13px] font-semibold text-primary hover:underline"
                >
                  {o.number}
                </Link>
                <span className="min-w-0 flex-1 truncate">{o.customer}</span>
                <span className="text-muted-foreground tabular-nums">
                  {o.remaining} unit{o.remaining === 1 ? "" : "s"} left ·
                  ordered {formatAgo(o.createdAt, now)}
                </span>
                <Link
                  href={`/admin/deliveries/new?order=${o.id}`}
                  className={cn(primary, "h-8 text-xs")}
                >
                  <Truck className="size-3.5" aria-hidden="true" />
                  Create challan
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/deliveries"
          statuses={deliveryStatuses}
          names={deliveryStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
          allCount={allCount}
        />
        <SearchBox
          action="/admin/deliveries"
          q={q}
          status={data.status}
          placeholder="Challan, order, customer, consignment or serial no."
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Challan#</th>
              <th scope="col">Sales order#</th>
              <th scope="col">Customer</th>
              <th scope="col">Delivery by</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-right">
                Units
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((d) => (
              <tr key={d.id} className="relative">
                <td className="whitespace-nowrap">{formatDay(d.date)}</td>
                <td>
                  <Link
                    href={`/admin/deliveries/${d.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {d.number}
                  </Link>
                </td>
                <td className="font-mono text-[13px]">{d.order.number}</td>
                <td>
                  <span className="block font-medium">
                    {d.company || d.name}
                  </span>
                  {d.company ? (
                    <span className="block text-xs text-muted-foreground">
                      {d.name}
                    </span>
                  ) : null}
                </td>
                <td className="text-muted-foreground">
                  {[d.method, d.trackingRef].filter(Boolean).join(" · ") || "—"}
                </td>
                <td>
                  <StatusBadge
                    status={d.status}
                    label={deliveryStatusName[d.status]}
                  />
                </td>
                <td className="text-right tabular-nums">{d.units}</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Truck}
          title={
            q || data.status ? "No challans match" : "No delivery challans yet"
          }
          text={
            q || data.status
              ? "Try another search or status."
              : "Create one from a confirmed sales order when the goods go out."
          }
        />
      )}

      <Pagination
        base="/admin/deliveries"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.status, q }}
      />
    </div>
  );
}
