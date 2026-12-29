// src/app/(dashboard)/admin/refunds/new/page.tsx
// Record a refund for ?customer= or ?supplier=; without one, who has an advance to pay back.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { RefundForm } from "@/components/admin/sales/refund-form";
import { PickRow } from "@/components/admin/shared/lists/doc-rows";
import { LineGroup } from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  ListCard,
} from "@/components/admin/shared/lists/list-page";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { btn } from "@/components/admin/shared/styles";
import { refundable, refundValues } from "@/lib/admin/sales/refunds";
import { formatMoney } from "@/lib/purchases/money";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Record a refund" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewRefundPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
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
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title={customer ? "Refund a customer" : "Refund from a supplier"}
        description={
          customer
            ? `Money you pay back to ${initial.party.name}`
            : `Money ${initial.party.name} paid back to you.`
        }
      />
      {initial.free.length ? (
        <RefundForm initial={initial} />
      ) : (
        <EmptyState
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
  const group = (kind: "CUSTOMER" | "SUPPLIER", title: string) => {
    const list = rows.filter((r) => r.kind === kind);
    return list.length ? (
      <LineGroup title={title} count={list.length}>
        {list.map((r) => (
          <PickRow
            key={`${r.id} ${r.currency}`}
            href={`/admin/refunds/new?${kind === "CUSTOMER" ? "customer" : "supplier"}=${r.id}`}
            name={r.name}
            note={
              kind === "CUSTOMER" ? "You pay them back" : "They pay you back"
            }
            amount={formatMoney(r.amount, r.currency)}
            step="Refund"
          />
        ))}
      </LineGroup>
    ) : null;
  };
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/refunds", label: "Refunds" }}
        title="Record a refund"
        description="Customers and suppliers with money that isn't used on an invoice or purchase."
      />
      {rows.length ? (
        <ListCard>
          {group("CUSTOMER", "Customers")}
          {group("SUPPLIER", "Suppliers")}
        </ListCard>
      ) : (
        <EmptyState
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
