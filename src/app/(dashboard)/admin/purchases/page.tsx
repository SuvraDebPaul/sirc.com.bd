// src/app/(dashboard)/admin/purchases/page.tsx
// Every purchase, newest first: ordered, received, billed and what's still to pay.

import { ShoppingCart } from "lucide-react";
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
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { purchaseStatusName } from "@/lib/admin/labels";
import { listPurchases, purchaseViews } from "@/lib/admin/purchases";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Purchases" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function PurchasesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PurchasesView {...props} />
    </Suspense>
  );
}

async function PurchasesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listPurchases({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const add = (
    <Link href="/admin/purchases/new" className={primary}>
      <ShoppingCart className="size-4" aria-hidden="true" />
      New purchase
    </Link>
  );
  const filtered = Boolean(q || data.view);
  const s = data.summary;
  const cards = [
    ["To pay suppliers", s.owed, "Goods or bill already here"],
    [
      "Overdue",
      s.overdue,
      `${s.overdueCount} ${s.overdueCount === 1 ? "bill" : "bills"} past the pay-by date`,
    ],
    [
      "On order",
      s.onOrder,
      `${s.onOrderCount} ${s.onOrderCount === 1 ? "purchase" : "purchases"} not received yet`,
    ],
  ] as const;

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Purchase deleted.</p> : null}
      <PageHeader
        section="/admin/purchases"
        title="Purchases"
        description="Orders to your suppliers, their bills, and what each item really cost."
        actions={add}
      />
      <section
        aria-label="Summary"
        className={cn(
          card,
          "mb-6 grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0",
        )}
      >
        {cards.map(([label, amount, note], i) => (
          <div key={label} className="px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {label}
            </p>
            <p
              className={cn(
                "mt-1 font-heading text-xl font-semibold tabular-nums",
                i === 1 && amount > 0 && "text-destructive",
              )}
            >
              {formatPrice(amount)}
            </p>
            <p className="text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </section>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/purchases"
          statuses={purchaseViews}
          names={{ ...purchaseStatusName, UNPAID: "To pay" }}
          counts={data.counts}
          current={data.view}
          allCount={data.all}
          q={q}
        />
        <SearchBox
          action="/admin/purchases"
          q={q}
          status={data.view}
          placeholder="Number, supplier, bill, item or sales order"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Purchase</th>
              <th scope="col">Supplier</th>
              <th scope="col">Status</th>
              <th scope="col">Bill</th>
              <th scope="col" className="text-right">
                Total
              </th>
              <th scope="col" className="text-right">
                Left to pay
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((p) => (
              <tr key={p.id} className="relative">
                <td>
                  <Link
                    href={`/admin/purchases/${p.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {p.number}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {formatDay(p.orderDate)}
                  </span>
                </td>
                <td>
                  <span className="font-medium">{p.supplier.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p._count.items} {p._count.items === 1 ? "item" : "items"}
                  </span>
                </td>
                <td>
                  <StatusBadge
                    status={p.status}
                    label={purchaseStatusName[p.status]}
                  />
                  {p.status === "ORDERED" && p.expectedDate ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Expected {formatDay(p.expectedDate)}
                    </span>
                  ) : null}
                </td>
                <td>
                  {p.billNumber ?? "—"}
                  {p.dueDate && p.balance > 0 ? (
                    <span
                      className={cn(
                        "block text-xs",
                        p.overdue
                          ? "font-medium text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      Pay by {formatDay(p.dueDate)}
                    </span>
                  ) : null}
                </td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatMoney(p.total, p.currency)}
                </td>
                <td
                  className={cn(
                    "text-right whitespace-nowrap tabular-nums",
                    p.overdue
                      ? "font-medium text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {p.status === "CANCELLED"
                    ? "—"
                    : p.balance > 0
                      ? formatMoney(p.balance, p.currency)
                      : p.total > 0
                        ? "Paid"
                        : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={ShoppingCart}
          title={filtered ? "No purchases match" : "No purchases yet"}
          text={
            filtered
              ? "Try another search or tab."
              : "Make one here, or use Buy items on a sales order to fill it in."
          }
          action={filtered ? undefined : add}
        />
      )}
      <Pagination
        base="/admin/purchases"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, status: data.view }}
      />
    </div>
  );
}
