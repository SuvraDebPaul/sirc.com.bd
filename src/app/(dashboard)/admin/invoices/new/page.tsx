// src/app/(dashboard)/admin/invoices/new/page.tsx
// New invoice: blank, or started from a quotation (?quotation=), an order (?order=) or a
// customer (?customer=). From a quotation, its lines, money and terms carry over.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { QuotationForm } from "@/components/admin/sales/quotation-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { newInvoiceValues } from "@/lib/admin/sales/invoices";
import { quotationSigners } from "@/lib/admin/sales/quotations";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "New invoice" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewInvoicePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewInvoiceView {...props} />
    </Suspense>
  );
}

async function NewInvoiceView({ searchParams }: Props) {
  const sp = await searchParams;
  const from = {
    quotation: one(sp.quotation),
    order: one(sp.order),
    customer: one(sp.customer),
  };
  const [initial, signers] = await Promise.all([
    newInvoiceValues(from),
    quotationSigners(),
  ]);
  const inv = initial.invoice;
  const back = inv?.quotationId
    ? { href: `/admin/quotations/${inv.quotationId}`, label: "Quotation" }
    : inv?.orderId
      ? { href: `/admin/orders/${inv.orderId}`, label: "Order" }
      : from.customer
        ? { href: `/admin/customers/${from.customer}`, label: "Customer" }
        : { href: "/admin/invoices", label: "Invoices" };

  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title="New invoice"
        description={
          inv?.orderNumber
            ? `For ${initial.company || initial.name}, from ${inv.orderNumber}. Check the lines and amounts, then save.`
            : "Add the customer and items, then save. You can send it and record payments from the next page."
        }
      />
      <QuotationForm initial={initial} signers={signers} />
    </div>
  );
}
