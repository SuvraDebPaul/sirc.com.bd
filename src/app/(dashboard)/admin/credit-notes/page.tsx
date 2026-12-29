// src/app/(dashboard)/admin/credit-notes/page.tsx
// Credit notes, newest first: ours to customers, and suppliers' to us.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  CreditFigures,
  CreditLines,
} from "@/components/admin/sales/return-list";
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
import {
  getCreditFigures,
  listCreditNotes,
  partyKinds,
} from "@/lib/admin/sales/credit-notes";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Credit notes" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function CreditNotesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <CreditNotesView {...props} />
    </Suspense>
  );
}

async function CreditNotesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getCreditFigures(),
    listCreditNotes({
      q,
      page: one(sp.page),
      status: one(sp.status),
      vat: one(sp.vat),
    }),
  ]);
  const status = data.kind;
  const vat = data.vat ? "needed" : undefined;
  const filtered = Boolean(q || status || vat);

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Credit notes</h1>
      {sp.deleted ? (
        <p className={successNotice}>Credit note deleted.</p>
      ) : null}
      <CreditFigures f={figures} kind={status} vat={data.vat} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/credit-notes"
            statuses={partyKinds}
            names={{ CUSTOMER: "To customers", SUPPLIER: "From suppliers" }}
            counts={data.counts}
            current={status}
            q={q}
            keep={{ vat }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/credit-notes"
              q={q}
              status={status}
              keep={{ vat }}
              placeholder="Number, name, item or serial"
            />
            <FilterMenu
              label="Any VAT form"
              options={[undefined, "needed"].map((v) => ({
                label: v ? "Mushak 6.7 needed" : "Any VAT form",
                href: hrefWith("/admin/credit-notes", { status, q, vat: v }),
                current: v === vat,
              }))}
            />
            <Link
              href="/admin/credit-notes/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              New credit note
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <CreditLines
            rows={data.rows}
            today={dhakaToday()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No credit notes match" : "No credit notes yet"}
            text={
              filtered
                ? "Try another search or tab."
                : "Make one from an invoice or a received purchase when goods come back or a price was wrong."
            }
          />
        )}

        <Pagination
          base="/admin/credit-notes"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, status, vat }}
        />
      </ListCard>
    </div>
  );
}
