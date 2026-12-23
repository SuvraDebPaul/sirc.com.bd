// src/app/(dashboard)/admin/refunds/page.tsx
// Money paid back: to customers, and by suppliers. Newest first.

import { Undo2 } from "lucide-react";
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
import { partyKinds } from "@/lib/admin/credit-notes";
import { listRefunds } from "@/lib/admin/refunds";
import { formatMoney } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Refunds" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function RefundsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <RefundsView {...props} />
    </Suspense>
  );
}

async function RefundsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listRefunds({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const add = (
    <Link href="/admin/refunds/new" className={primary}>
      <Undo2 className="size-4" aria-hidden="true" />
      Record a refund
    </Link>
  );
  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Refund deleted.</p> : null}
      <PageHeader
        section="/admin/refunds"
        title="Refunds"
        description="Money paid back to customers, and money suppliers paid back to you."
        actions={add}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusTabs
          base="/admin/refunds"
          statuses={partyKinds}
          names={{ CUSTOMER: "To customers", SUPPLIER: "From suppliers" }}
          counts={data.counts}
          current={data.kind}
          q={q}
        />
        <SearchBox
          action="/admin/refunds"
          q={q}
          status={data.kind}
          placeholder="Number, reference or name"
        />
      </div>
      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Number</th>
              <th scope="col">Customer or supplier</th>
              <th scope="col">Mode</th>
              <th scope="col">Reference</th>
              <th scope="col" className="text-right">
                Amount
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
                    href={`/admin/refunds/${r.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {r.number}
                  </Link>
                </td>
                <td className="font-medium">
                  {r.party}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {r.kind === "CUSTOMER" ? "Money out" : "Money in"}
                  </span>
                </td>
                <td>{r.mode}</td>
                <td className="text-muted-foreground">{r.reference || "—"}</td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatMoney(r.amount, r.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Undo2}
          title={q || data.kind ? "No refunds match" : "No refunds yet"}
          text={
            q || data.kind
              ? "Try another search or tab."
              : "Money that was paid but isn't used on an invoice or purchase can be paid back here."
          }
          action={q || data.kind ? undefined : add}
        />
      )}
      <Pagination
        base="/admin/refunds"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, status: data.kind }}
      />
    </div>
  );
}
