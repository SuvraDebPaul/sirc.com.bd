// src/app/(dashboard)/admin/quotations/new/page.tsx
// New quotation: blank, or started from a quote request (?lead=) or a customer (?customer=).

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { QuotationForm } from "@/components/admin/quotation-form";
import { PageHeader } from "@/components/admin/ui";
import { newQuotationValues, quotationSigners } from "@/lib/admin/quotations";

export const metadata: Metadata = { title: "New quotation" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewQuotationPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <NewQuotationView {...props} />
    </Suspense>
  );
}

async function NewQuotationView({ searchParams }: Props) {
  const sp = await searchParams;
  const lead = one(sp.lead);
  const customer = one(sp.customer);
  const [initial, signers] = await Promise.all([
    newQuotationValues({ lead, customer }),
    quotationSigners(),
  ]);
  const back = initial.quoteRequestId
    ? { href: `/admin/leads/${initial.quoteRequestId}`, label: "Lead" }
    : customer
      ? { href: `/admin/customers/${customer}`, label: "Customer" }
      : { href: "/admin/quotations", label: "Quotations" };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={back}
        title="New quotation"
        description={
          initial.requestRef
            ? `For ${initial.company || initial.name}, answering ${initial.requestRef}. Check the prices, then save.`
            : "Add the customer and items, then save. You can send it from the next page."
        }
      />
      <QuotationForm initial={initial} signers={signers} />
    </div>
  );
}
