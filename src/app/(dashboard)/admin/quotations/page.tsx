// src/app/(dashboard)/admin/quotations/page.tsx
// Quotations: how many are open and how they end, then every one, newest first.

import { FilePlus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  QuotationFigures,
  QuotationLines,
} from "@/components/admin/sales/quotation-list";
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
  getQuotationFigures,
  listQuotations,
} from "@/lib/admin/sales/quotations";
import { quotationStageName, quotationStages } from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Quotations" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function QuotationsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <QuotationsView {...props} />
    </Suspense>
  );
}

async function QuotationsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getQuotationFigures(),
    listQuotations({ status: one(sp.status), q, page: one(sp.page) }),
  ]);
  const { status } = data;
  const filtered = Boolean(q || status);

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.deleted ? <p className={successNotice}>Quotation deleted.</p> : null}
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Quotations</h1>
      <QuotationFigures f={figures} status={status} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/quotations"
            statuses={quotationStages}
            names={quotationStageName}
            counts={data.counts}
            current={status}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/quotations"
              q={q}
              status={status}
              placeholder="Number, customer, phone or product"
            />
            <Link href="/admin/quotations/new" className={primary}>
              <FilePlus2 className="size-4" aria-hidden="true" />
              New quotation
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <QuotationLines
            rows={data.rows}
            today={dhakaToday()}
            days={figures.days}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No quotations match" : "No quotations yet"}
            text={
              filtered
                ? "Try another search or status."
                : "Make one from a lead, a customer's page, or with “New quotation”."
            }
          />
        )}

        <Pagination
          base="/admin/quotations"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status, q }}
        />
      </ListCard>
    </div>
  );
}
