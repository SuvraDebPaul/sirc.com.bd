// src/app/(dashboard)/admin/quotations/new/page.tsx
// New quotation: blank, or started from a lead (?lead=), equipment in for
// repair (?repair=), a customer (?customer=) or a product (?product=).

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { QuotationForm } from "@/components/admin/sales/quotation-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import {
  newQuotationValues,
  quotationSigners,
} from "@/lib/admin/sales/quotations";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "New quotation" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewQuotationPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewQuotationView {...props} />
    </Suspense>
  );
}

async function NewQuotationView({ searchParams }: Props) {
  const sp = await searchParams;
  const lead = one(sp.lead);
  const customer = one(sp.customer);
  const repair = one(sp.repair);
  const product = one(sp.product);
  const [initial, signers] = await Promise.all([
    newQuotationValues({ lead, customer, repair, product }),
    quotationSigners(),
  ]);
  const back = initial.quoteRequestId
    ? { href: `/admin/leads/${initial.quoteRequestId}`, label: "Lead" }
    : initial.repairs
      ? { href: `/admin/repairs/${repair}`, label: "Repair job" }
      : customer
        ? { href: `/admin/customers/${customer}`, label: "Customer" }
        : product
          ? { href: "/admin/products", label: "Products" }
          : { href: "/admin/quotations", label: "Quotations" };

  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title="New quotation"
        description={
          initial.requestRef
            ? `For ${initial.company || initial.name}, answering ${initial.requestRef}. Check the prices, then save.`
            : initial.repairs
              ? `For ${initial.company || initial.name}, repair of ${initial.repairs.map((r) => r.number).join(", ")}. Add the price, then save.`
              : "Add the customer and items, then save. You can send it from the next page."
        }
      />
      <QuotationForm initial={initial} signers={signers} />
    </div>
  );
}
