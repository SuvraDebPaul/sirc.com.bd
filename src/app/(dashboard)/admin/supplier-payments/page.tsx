// src/app/(dashboard)/admin/supplier-payments/page.tsx
// Every payment to a supplier, newest first, and the purchases it paid.

import { Banknote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { card, primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  TableFrame,
} from "@/components/admin/ui";
import { listSupplierPayments } from "@/lib/admin/supplier-payments";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments made" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SupplierPaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <SupplierPaymentsView {...props} />
    </Suspense>
  );
}

async function SupplierPaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listSupplierPayments({ q, page: one(sp.page) });
  const add = (
    <Link href="/admin/supplier-payments/new" className={primary}>
      <Banknote className="size-4" aria-hidden="true" />
      Pay a supplier
    </Link>
  );
  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Payment deleted.</p> : null}
      <PageHeader
        section="/admin/supplier-payments"
        title="Payments made"
        description="Money out to suppliers, and the purchases it paid."
        actions={add}
      />
      <section aria-label="Summary" className={cn(card, "mb-6 px-5 py-4")}>
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Paid this month
        </p>
        <p className="mt-1 font-heading text-xl font-semibold tabular-nums">
          {formatPrice(data.thisMonth)}
        </p>
        <p className="text-xs text-muted-foreground">
          {data.thisMonthCount}{" "}
          {data.thisMonthCount === 1 ? "payment" : "payments"}
        </p>
      </section>
      <div className="mb-4 flex justify-end">
        <SearchBox
          action="/admin/supplier-payments"
          q={q}
          placeholder="Voucher, reference, supplier or purchase"
        />
      </div>
      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Voucher</th>
              <th scope="col">Supplier</th>
              <th scope="col">Purchases</th>
              <th scope="col">Mode</th>
              <th scope="col" className="text-right">
                Amount
              </th>
              <th scope="col" className="text-right">
                Advance left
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
                    href={`/admin/supplier-payments/${r.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {r.number}
                  </Link>
                </td>
                <td className="font-medium">{r.supplier.name}</td>
                <td className="font-mono text-[13px] text-muted-foreground">
                  {r.allocations.map((a) => a.purchase.number).join(", ") ||
                    "—"}
                </td>
                <td>{r.mode}</td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatMoney(r.amount, r.currency)}
                  {r.currency === TAKA ? null : (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {formatPrice(r.amountTaka)}
                    </span>
                  )}
                </td>
                <td
                  className={cn(
                    "text-right whitespace-nowrap tabular-nums",
                    r.unused > 0
                      ? "font-medium text-amber-700"
                      : "text-muted-foreground",
                  )}
                >
                  {r.unused > 0 ? formatMoney(r.unused, r.currency) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Banknote}
          title={q ? "No payments match" : "No payments yet"}
          text={
            q
              ? "Try another search."
              : "Use Pay supplier on a purchase, or record one here."
          }
          action={q ? undefined : add}
        />
      )}
      <Pagination
        base="/admin/supplier-payments"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q }}
      />
    </div>
  );
}
