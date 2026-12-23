// src/app/(dashboard)/admin/refunds/new/page.tsx
// Record a refund for ?customer= or ?supplier=; without one, who has an advance to pay back.

import { Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { RefundForm } from "@/components/admin/refund-form";
import { btn } from "@/components/admin/styles";
import { EmptyState, PageHeader, TableFrame } from "@/components/admin/ui";
import { refundable, refundValues } from "@/lib/admin/refunds";
import { formatMoney } from "@/lib/purchases/money";

export const metadata: Metadata = { title: "Record a refund" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewRefundPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <NewRefundView {...props} />
    </Suspense>
  );
}

async function NewRefundView({ searchParams }: Props) {
  const sp = await searchParams;
  const customer = one(sp.customer);
  const supplier = one(sp.supplier);
  if (!customer && !supplier) return <PickView />;
  const initial = await refundValues({ customer, supplier });
  if (!initial) notFound();
  const back = customer
    ? { href: `/admin/customers/${customer}`, label: initial.party.name }
    : { href: `/admin/suppliers/${supplier}`, label: initial.party.name };
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={back}
        title={customer ? "Refund a customer" : "Refund from a supplier"}
        description={
          customer
            ? `Money you pay back to ${initial.party.name}.`
            : `Money ${initial.party.name} paid back to you.`
        }
      />
      {initial.free.length ? (
        <RefundForm initial={initial} />
      ) : (
        <EmptyState
          icon={Undo2}
          title="Nothing to pay back"
          text={
            customer
              ? "All their payments are used on invoices. If goods came back or a price was wrong, make a credit note on the invoice first."
              : "All payments to them are used on purchases. If goods went back or a price was wrong, record their credit note on the purchase first."
          }
          action={
            <Link href="/admin/credit-notes/new" className={btn}>
              New credit note
            </Link>
          }
        />
      )}
    </div>
  );
}

async function PickView() {
  const rows = await refundable();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: "/admin/refunds", label: "Refunds" }}
        title="Record a refund"
        description="Customers and suppliers with money that isn't used on an invoice or purchase."
      />
      {rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Refund</th>
              <th scope="col" className="text-right">
                Can be paid back
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.id} ${r.currency}`} className="relative">
                <td>
                  <Link
                    href={`/admin/refunds/new?${r.kind === "CUSTOMER" ? "customer" : "supplier"}=${r.id}`}
                    className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                  >
                    {r.name}
                  </Link>
                </td>
                <td className="text-muted-foreground">
                  {r.kind === "CUSTOMER" ? "You pay them" : "They pay you"}
                </td>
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
          title="Nobody has unused money"
          text="If goods came back or a price was wrong on a paid invoice, make a credit note first: the money then shows here."
          action={
            <Link href="/admin/credit-notes/new" className={btn}>
              New credit note
            </Link>
          }
        />
      )}
    </div>
  );
}
