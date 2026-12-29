// src/app/(dashboard)/admin/deliveries/page.tsx
// Deliveries: what still has to go out, then every challan, newest first.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  DeliveryFigures,
  DeliveryLines,
  WaitingOrders,
} from "@/components/admin/sales/delivery-list";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { successNotice } from "@/components/admin/shared/styles";
import {
  getDeliveryFigures,
  listDeliveries,
} from "@/lib/admin/sales/deliveries";
import {
  deliveryStatuses,
  deliveryStatusName,
} from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Deliveries" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function DeliveriesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <DeliveriesView {...props} />
    </Suspense>
  );
}

async function DeliveriesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getDeliveryFigures(),
    listDeliveries({ status: one(sp.status), q, page: one(sp.page) }),
  ]);
  const { status } = data;
  const filtered = Boolean(q || status);
  const today = dhakaToday();
  const sender = figures.staff.name;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Deliveries</h1>
      {sp.deleted ? <p className={successNotice}>Challan deleted.</p> : null}
      <DeliveryFigures f={figures} status={status} today={today} />

      {filtered || data.page > 1 ? null : (
        <WaitingOrders
          orders={figures.waiting}
          today={today}
          now={Date.now()}
          sender={sender}
        />
      )}

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/deliveries"
            statuses={deliveryStatuses}
            names={deliveryStatusName}
            counts={data.counts}
            current={status}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/deliveries"
              q={q}
              status={status}
              placeholder="Challan, order, customer or serial no."
            />
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <DeliveryLines rows={data.rows} today={today} sender={sender} />
        ) : (
          <EmptyState
            title={filtered ? "No challans match" : "No delivery challans yet"}
            text={
              filtered
                ? "Try another search or status."
                : "Make one from a confirmed sales order when the goods go out."
            }
          />
        )}

        <Pagination
          base="/admin/deliveries"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status, q }}
        />
      </ListCard>
    </div>
  );
}
