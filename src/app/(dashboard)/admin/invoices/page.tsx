// src/app/(dashboard)/admin/invoices/page.tsx
// Invoices: what customers owe and what's late, then every invoice, newest first.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  InvoiceFigures,
  InvoiceLines,
} from "@/components/admin/sales/invoice-list";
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
import { primary, successNotice } from "@/components/admin/shared/styles";
import { getInvoiceFigures, listInvoices } from "@/lib/admin/sales/invoices";
import {
  type InvoiceState,
  invoiceDueName,
  invoiceDues,
  invoiceStatusName,
} from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Invoices" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const tabs: InvoiceState[] = [
  "DRAFT",
  "SENT",
  "OVERDUE",
  "PARTIALLY_PAID",
  "PAID",
  "VOID",
];

export default function InvoicesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <InvoicesView {...props} />
    </Suspense>
  );
}

async function InvoicesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getInvoiceFigures(),
    listInvoices({
      status: one(sp.status),
      due: one(sp.due),
      q,
      page: one(sp.page),
    }),
  ]);
  const { status, due } = data;
  const filtered = Boolean(q || status || due);
  const today = dhakaToday();
  // Overdue ones are also among the sent and partly paid
  const { OVERDUE: _late, ...stored } = data.counts;
  const allCount = Object.values(stored).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Invoices</h1>
      {sp.deleted ? <p className={successNotice}>Invoice deleted.</p> : null}
      <InvoiceFigures f={figures} status={status} due={due} today={today} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/invoices"
            statuses={tabs}
            names={invoiceStatusName}
            counts={data.counts}
            current={status}
            q={q}
            keep={{ due }}
            allCount={allCount}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/invoices"
              q={q}
              status={status}
              keep={{ due }}
              placeholder="Number, customer or product"
            />
            <FilterMenu
              label="Any due date"
              options={[undefined, ...invoiceDues].map((d) => ({
                label: d ? invoiceDueName[d] : "Any due date",
                href: hrefWith("/admin/invoices", { status, q, due: d }),
                current: d === due,
              }))}
            />
            <Link
              href="/admin/invoices/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              New invoice
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <InvoiceLines
            rows={data.rows}
            today={today}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No invoices match" : "No invoices yet"}
            text={
              filtered
                ? "Try another search, status or due date."
                : "Make one from an accepted quotation, an order, a customer's page, or here."
            }
          />
        )}

        <Pagination
          base="/admin/invoices"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status, q, due }}
        />
      </ListCard>
    </div>
  );
}
