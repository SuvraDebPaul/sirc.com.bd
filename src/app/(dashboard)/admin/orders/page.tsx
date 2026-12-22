// src/app/(dashboard)/admin/orders/page.tsx

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatAgo, formatDateTime, formatPhone } from "@/lib/admin/format";
import { orderStatuses, orderStatusName } from "@/lib/admin/labels";
import { listOrders } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Sales orders" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function OrdersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <OrdersView {...props} />
    </Suspense>
  );
}

async function OrdersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listOrders({
    status: one(sp.status),
    q,
    page: one(sp.page),
  });
  const now = Date.now();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/orders"
        title="Sales orders"
        description="Orders placed on the website and orders made from accepted quotations."
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/orders"
          statuses={orderStatuses}
          names={orderStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
        />
        <SearchBox
          action="/admin/orders"
          q={q}
          status={data.status}
          placeholder="Order number, phone or name"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Customer</th>
              <th scope="col">District</th>
              <th scope="col" className="text-right">
                Total
              </th>
              <th scope="col">Status</th>
              <th scope="col">Placed</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((o) => (
              <tr key={o.id} className="relative">
                <td>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {o.number}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {o._count.items} {o._count.items === 1 ? "line" : "lines"}
                  </span>
                </td>
                <td>
                  <span className="block font-medium">{o.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[o.company, formatPhone(o.phone)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </td>
                <td>{o.district}</td>
                <td className="text-right font-medium tabular-nums">
                  {formatPrice(o.total)}
                </td>
                <td>
                  <StatusBadge
                    status={o.status}
                    label={orderStatusName[o.status]}
                  />
                </td>
                <td className="whitespace-nowrap text-muted-foreground">
                  <time
                    dateTime={o.createdAt.toISOString()}
                    title={formatDateTime(o.createdAt)}
                  >
                    {formatAgo(o.createdAt, now)}
                  </time>
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          title={q || data.status ? "No orders match" : "No orders yet"}
          text={
            q || data.status
              ? "Try another search or status."
              : "Orders placed at checkout will appear here."
          }
        />
      )}

      <Pagination
        base="/admin/orders"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.status, q }}
      />
    </div>
  );
}
