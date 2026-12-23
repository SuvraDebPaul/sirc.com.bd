// src/app/(dashboard)/admin/supplier-payments/[id]/page.tsx
// One payment to a supplier: what it paid, from which account, and its history.

import {
  History,
  PencilLine,
  ShoppingCart,
  Undo2,
  Warehouse,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditList } from "@/components/admin/credit-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, successNotice } from "@/components/admin/styles";
import { DeleteSupplierPayment } from "@/components/admin/supplier-payment-form";
import { Timeline } from "@/components/admin/timeline";
import { DetailList, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { getSupplierPayment } from "@/lib/admin/supplier-payments";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Payment made" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SupplierPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <SupplierPaymentView {...props} />
    </Suspense>
  );
}

async function SupplierPaymentView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [p, activities, staff, sp] = await Promise.all([
    getSupplierPayment(id),
    getActivities("SUPPLIER_PAYMENT", id),
    requireStaff(),
    searchParams,
  ]);
  if (!p) notFound();
  const money = (n: number) => formatMoney(n, p.currency);
  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Payment saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/supplier-payments", label: "Payments made" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{p.number}</span>
            {p.unused > 0 ? (
              <Pill tone="amber">{money(p.unused)} advance</Pill>
            ) : (
              <Pill tone={p.refunds.length ? "gray" : "green"}>
                {p.refunds.length
                  ? p.allocations.length
                    ? "Applied and refunded"
                    : "Refunded"
                  : "Applied"}
              </Pill>
            )}
          </span>
        }
        description={`${p.supplier.name} · ${money(p.amount)} · ${formatDay(p.date)} · ${p.mode}`}
        actions={
          <Link href={`/admin/supplier-payments/${p.id}/edit`} className={btn}>
            <PencilLine className="size-4" aria-hidden="true" />
            {p.unused > 0 ? "Edit or apply" : "Edit"}
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Paid for" icon={ShoppingCart}>
            {p.allocations.length ? (
              <ul className="-my-2 divide-y">
                {p.allocations.map((a) => (
                  <li
                    key={a.purchase.id}
                    className="relative flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/purchases/${a.purchase.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {a.purchase.number}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.purchase.billNumber
                          ? `Bill ${a.purchase.billNumber} · `
                          : ""}
                        total {money(a.purchase.total)}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">
                      {money(a.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Not applied to a purchase: it&apos;s an advance with them. Use
                Edit to apply it.
              </p>
            )}
          </Panel>
          {p.refunds.length ? (
            <Panel title="Paid back" icon={Undo2}>
              <CreditList
                rows={p.refunds.map((f) => ({
                  ...f,
                  href: `/admin/refunds/${f.id}`,
                  amount: money(f.amount),
                }))}
              />
            </Panel>
          ) : null}

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="SUPPLIER_PAYMENT" id={p.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Details" icon={Warehouse}>
            <DetailList
              items={[
                {
                  label: "Supplier",
                  value: (
                    <Link
                      href={`/admin/suppliers/${p.supplier.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {p.supplier.name}
                    </Link>
                  ),
                },
                { label: "Paid from", value: p.account?.name },
                {
                  label: "In taka",
                  value:
                    p.currency === TAKA
                      ? null
                      : `${formatPrice(p.amountTaka)} (1 ${p.currency} = ${round2(p.amountTaka / p.amount)})`,
                },
                { label: "Reference", value: p.reference },
                {
                  label: "Notes",
                  value: p.notes ? (
                    <span className="whitespace-pre-line">{p.notes}</span>
                  ) : null,
                },
                { label: "Recorded by", value: p.recordedBy?.name },
                { label: "Recorded", value: formatDateTime(p.createdAt) },
              ]}
            />
          </Panel>
          {staff.role === "ADMIN" ? (
            <Panel title="Delete">
              <DeleteSupplierPayment
                id={p.id}
                number={p.number}
                purchases={p.allocations.map((a) => a.purchase.number)}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins; the purchases it paid become unpaid again.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
