// src/app/(dashboard)/admin/stock/page.tsx
// Stock: what's on the shelf, promised and on the way, and finding one unit by its serial
// number.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import {
  SerialLines,
  StockFigures,
  StockLines,
} from "@/components/admin/stock/stock-list";
import { listStock, stockViewName, stockViews } from "@/lib/admin/stock/stock";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Stock" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function StockPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <StockView {...props} />
    </Suspense>
  );
}

async function StockView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listStock({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const { view } = data;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Stock</h1>
      <StockFigures s={data} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/stock"
            statuses={stockViews}
            names={stockViewName}
            counts={data.counts}
            current={view}
            allCount={data.all}
            q={q}
          />
          <SearchBox
            action="/admin/stock"
            q={q}
            status={view}
            placeholder="Any product, or a serial number"
          />
        </ListToolbar>

        {data.serials.length ? <SerialLines units={data.serials} /> : null}
        {data.rows.length ? (
          <StockLines
            rows={data.rows}
            title={q ? "Products found" : "By name"}
          />
        ) : data.serials.length ? null : (
          <EmptyState
            title={
              q
                ? "No products match"
                : view
                  ? "Nothing here"
                  : "No stock recorded yet"
            }
            text={
              q
                ? "Try the model number, or part of the name."
                : view
                  ? "Pick another tab to see other products."
                  : "Search for a product you have on the shelf, open it and enter how many you counted. Purchases you mark received are added by themselves."
            }
          />
        )}

        <Pagination
          base="/admin/stock"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, status: view }}
        />
      </ListCard>
      <p className="mt-4 px-1 text-[13px] text-muted-foreground">
        Goods come in when a purchase is received and go out when a challan is
        dispatched. For a product that isn&apos;t listed, search its name. The
        website&apos;s availability is set on each product.
      </p>
    </div>
  );
}
