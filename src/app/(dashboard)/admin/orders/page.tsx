// src/app/(dashboard)/admin/orders/page.tsx
// Sales orders: what's in hand and what isn't billed yet, then every order, newest first.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { OrderFigures, OrderLines } from "@/components/admin/sales/order-list";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { getOrderFigures, listOrders } from "@/lib/admin/sales/orders";
import {
  orderBillingName,
  orderBillings,
  orderStatuses,
  orderStatusName,
} from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Sales orders" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function OrdersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <OrdersView {...props} />
    </Suspense>
  );
}

async function OrdersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getOrderFigures(),
    listOrders({
      status: one(sp.status),
      billing: one(sp.billing),
      q,
      page: one(sp.page),
    }),
  ]);
  const { status, billing } = data;
  const filtered = Boolean(q || status || billing);
  const today = dhakaToday();

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Sales orders</h1>
      <OrderFigures
        f={figures}
        status={status}
        billing={billing}
        today={today}
      />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/orders"
            statuses={orderStatuses}
            names={orderStatusName}
            counts={data.counts}
            current={status}
            q={q}
            keep={{ billing }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/orders"
              q={q}
              status={status}
              keep={{ billing }}
              placeholder="Order or PO number, phone or name"
            />
            <FilterMenu
              label="Any billing"
              options={[undefined, ...orderBillings].map((b) => ({
                label: b ? orderBillingName[b] : "Any billing",
                href: hrefWith("/admin/orders", { status, q, billing: b }),
                current: b === billing,
              }))}
            />
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <OrderLines
            rows={data.rows}
            today={today}
            now={Date.now()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No orders match" : "No orders yet"}
            text={
              filtered
                ? "Try another search, status or billing."
                : "Orders placed on the website, and those made from accepted quotations, appear here."
            }
          />
        )}

        <Pagination
          base="/admin/orders"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status, q, billing }}
        />
      </ListCard>
    </div>
  );
}
