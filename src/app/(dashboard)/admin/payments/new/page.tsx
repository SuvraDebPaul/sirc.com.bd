// src/app/(dashboard)/admin/payments/new/page.tsx
// Record a payment: blank, for an invoice (?invoice=, its balance pre-filled) or for a
// customer (?customer=), or an advance against their purchase order (?po=).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PaymentForm } from "@/components/admin/sales/payment-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { paymentFormValues } from "@/lib/admin/sales/payments";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Record payment" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewPaymentView {...props} />
    </Suspense>
  );
}

async function NewPaymentView({ searchParams }: Props) {
  const sp = await searchParams;
  const invoice = one(sp.invoice);
  const customer = one(sp.customer);
  const po = one(sp.po);
  const initial = await paymentFormValues({ invoice, customer, po });
  if (!initial) notFound();
  const back = invoice
    ? { href: `/admin/invoices/${invoice}`, label: "Invoice" }
    : customer
      ? { href: `/admin/customers/${customer}`, label: "Customer" }
      : { href: "/admin/payments", label: "Payments received" };
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title="Record payment"
        description={
          initial.customer
            ? `From ${initial.customer.label}: check the amount and how it's applied, then save.`
            : "Pick the customer, enter what they paid, and apply it to their invoices."
        }
      />
      <PaymentForm initial={initial} />
    </div>
  );
}
