// src/app/(dashboard)/admin/quotations/page.tsx
// Every quotation, newest first, by status. Sent ones past their date show as expired.

import { FilePlus2, FileSignature } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatPhone } from "@/lib/admin/format";
import {
  quotationState,
  quotationStatuses,
  quotationStatusName,
} from "@/lib/admin/labels";
import { listQuotations } from "@/lib/admin/quotations";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Quotations" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function QuotationsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <QuotationsView {...props} />
    </Suspense>
  );
}

async function QuotationsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listQuotations({
    status: one(sp.status),
    q,
    page: one(sp.page),
  });

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Quotation deleted.</p> : null}
      <PageHeader
        section="/admin/quotations"
        title="Quotations"
        description="Priced offers sent to customers as a PDF and an online page they can accept."
        actions={
          <Link href="/admin/quotations/new" className={primary}>
            <FilePlus2 className="size-4" aria-hidden="true" />
            New quotation
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/quotations"
          statuses={quotationStatuses}
          names={quotationStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
        />
        <SearchBox
          action="/admin/quotations"
          q={q}
          status={data.status}
          placeholder="Number, customer, phone or product"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Quotation#</th>
              <th scope="col">Customer</th>
              <th scope="col">For</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => {
              const state = quotationState(r.status, r.validUntil);
              const more = r._count.items - r.items.length;
              return (
                <tr key={r.id} className="relative">
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDay(r.quoteDate)}
                  </td>
                  <td>
                    <Link
                      href={`/admin/quotations/${r.id}`}
                      className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                    >
                      {r.number}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      Valid until {formatDay(r.validUntil)}
                      {r.createdBy ? ` · ${r.createdBy.name}` : ""}
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium">
                      {r.company || r.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {[r.company ? r.name : null, formatPhone(r.phone)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </td>
                  <td className="max-w-xs">
                    <span className="line-clamp-2">
                      {r.items[0]?.name ?? "—"}
                      {more > 0 ? ` +${more} more` : ""}
                    </span>
                  </td>
                  <td>
                    <StatusBadge
                      status={state}
                      label={r.orderId ? "Ordered" : quotationStatusName[state]}
                    />
                  </td>
                  <td className="text-right font-medium whitespace-nowrap tabular-nums">
                    {formatPrice(r.total)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={FileSignature}
          title={q || data.status ? "No quotations match" : "No quotations yet"}
          text={
            q || data.status
              ? "Try another search or status."
              : "Make one from a lead, a customer's page, or here."
          }
          action={
            q || data.status ? undefined : (
              <Link href="/admin/quotations/new" className={primary}>
                <FilePlus2 className="size-4" aria-hidden="true" />
                New quotation
              </Link>
            )
          }
        />
      )}

      <Pagination
        base="/admin/quotations"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.status, q }}
      />
    </div>
  );
}
