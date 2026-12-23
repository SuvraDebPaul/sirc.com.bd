// src/app/(dashboard)/admin/credit-notes/page.tsx
// Every credit note, newest first: ours to customers, and suppliers' to us.

import { FileMinus2 } from "lucide-react";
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
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { listCreditNotes, partyKinds } from "@/lib/admin/credit-notes";
import { formatMoney } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Credit notes" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function CreditNotesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CreditNotesView {...props} />
    </Suspense>
  );
}

async function CreditNotesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listCreditNotes({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const add = (
    <Link href="/admin/credit-notes/new" className={primary}>
      <FileMinus2 className="size-4" aria-hidden="true" />
      New credit note
    </Link>
  );
  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? (
        <p className={successNotice}>Credit note deleted.</p>
      ) : null}
      <PageHeader
        section="/admin/credit-notes"
        title="Credit notes"
        description="Goods that came back, and money taken off an invoice or a supplier's bill."
        actions={add}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusTabs
          base="/admin/credit-notes"
          statuses={partyKinds}
          names={{ CUSTOMER: "To customers", SUPPLIER: "From suppliers" }}
          counts={data.counts}
          current={data.kind}
          q={q}
        />
        <SearchBox
          action="/admin/credit-notes"
          q={q}
          status={data.kind}
          placeholder="Number, name, invoice, item or serial"
        />
      </div>
      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Number</th>
              <th scope="col">Customer or supplier</th>
              <th scope="col">Against</th>
              <th scope="col">Reason</th>
              <th scope="col" className="text-right">
                Credit
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="relative">
                <td className="whitespace-nowrap text-muted-foreground">
                  {formatDay(r.date)}
                </td>
                <td>
                  <Link
                    href={`/admin/credit-notes/${r.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {r.number}
                  </Link>
                </td>
                <td className="font-medium">
                  {r.party}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {r.kind === "CUSTOMER" ? "Customer" : "Supplier"}
                  </span>
                </td>
                <td className="font-mono text-[13px] text-muted-foreground">
                  {r.against}
                </td>
                <td>{r.reason}</td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatMoney(r.total, r.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={FileMinus2}
          title={
            q || data.kind ? "No credit notes match" : "No credit notes yet"
          }
          text={
            q || data.kind
              ? "Try another search or tab."
              : "Make one from an invoice or a received purchase when goods come back or a price was wrong."
          }
          action={q || data.kind ? undefined : add}
        />
      )}
      <Pagination
        base="/admin/credit-notes"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, status: data.kind }}
      />
    </div>
  );
}
