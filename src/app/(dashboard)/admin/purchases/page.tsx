// src/app/(dashboard)/admin/purchases/page.tsx
// Purchases: goods on the way and bills to pay, then every purchase, newest first.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  PurchaseFigures,
  PurchaseLines,
} from "@/components/admin/purchases/purchase-list";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { primary, successNotice } from "@/components/admin/shared/styles";
import {
  getPurchaseFigures,
  listPurchases,
  purchaseViews,
} from "@/lib/admin/purchases/purchases";
import { purchaseStatusName } from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Purchases" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PurchasesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <PurchasesView {...props} />
    </Suspense>
  );
}

async function PurchasesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getPurchaseFigures(),
    listPurchases({ q, page: one(sp.page), status: one(sp.status) }),
  ]);
  const { view } = data;
  const filtered = Boolean(q || view);
  const today = dhakaToday();

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Purchases</h1>
      {sp.deleted ? <p className={successNotice}>Purchase deleted.</p> : null}
      <PurchaseFigures f={figures} view={view} today={today} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/purchases"
            statuses={purchaseViews}
            names={{
              ...purchaseStatusName,
              UNPAID: "To pay",
              OVERDUE: "Overdue",
            }}
            counts={data.counts}
            current={view}
            allCount={data.all}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/purchases"
              q={q}
              status={view}
              placeholder="Number, supplier, bill, item or order"
            />
            <Link
              href="/admin/purchases/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              New purchase
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <PurchaseLines
            rows={data.rows}
            today={today}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No purchases match" : "No purchases yet"}
            text={
              filtered
                ? "Try another search or tab."
                : "Make one here, or use Buy items on a sales order to fill it in."
            }
          />
        )}

        <Pagination
          base="/admin/purchases"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status: view, q }}
        />
      </ListCard>
    </div>
  );
}
