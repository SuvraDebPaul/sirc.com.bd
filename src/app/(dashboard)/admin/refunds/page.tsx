// src/app/(dashboard)/admin/refunds/page.tsx
// Money paid back, newest first: to customers, and by suppliers.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  RefundFigures,
  RefundLines,
} from "@/components/admin/sales/return-list";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { primary, successNotice } from "@/components/admin/shared/styles";
import { partyKinds } from "@/lib/admin/sales/credit-notes";
import { getRefundFigures, listRefunds } from "@/lib/admin/sales/refunds";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Refunds" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function RefundsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <RefundsView {...props} />
    </Suspense>
  );
}

async function RefundsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getRefundFigures(),
    listRefunds({
      q,
      page: one(sp.page),
      status: one(sp.status),
    }),
  ]);
  const status = data.kind;
  const filtered = Boolean(q || status);

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Refunds</h1>
      {sp.deleted ? <p className={successNotice}>Refund deleted.</p> : null}
      <RefundFigures f={figures} kind={status} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/refunds"
            statuses={partyKinds}
            names={{ CUSTOMER: "To customers", SUPPLIER: "From suppliers" }}
            counts={data.counts}
            current={status}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/refunds"
              q={q}
              status={status}
              placeholder="Number, reference or name"
            />
            <Link href="/admin/refunds/new" className={cn(primary, "shrink-0")}>
              <Plus className="size-4" aria-hidden="true" />
              Record a refund
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <RefundLines
            rows={data.rows}
            today={dhakaToday()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No refunds match" : "No refunds yet"}
            text={
              filtered
                ? "Try another search or tab."
                : "Money that was paid but isn't used on an invoice or purchase can be paid back here."
            }
          />
        )}

        <Pagination
          base="/admin/refunds"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, status }}
        />
      </ListCard>
    </div>
  );
}
