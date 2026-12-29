// src/app/(dashboard)/admin/supplier-payments/new/page.tsx
// Pay a supplier: blank, for a supplier (?supplier=) or one purchase (?purchase=, its balance
// filled in).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { SupplierPaymentForm } from "@/components/admin/purchases/supplier-payment-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { supplierPaymentValues } from "@/lib/admin/purchases/supplier-payments";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Pay a supplier" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewSupplierPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewSupplierPaymentView {...props} />
    </Suspense>
  );
}

async function NewSupplierPaymentView({ searchParams }: Props) {
  const sp = await searchParams;
  const supplier = one(sp.supplier);
  const purchase = one(sp.purchase);
  const initial = await supplierPaymentValues({ supplier, purchase });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={
          purchase
            ? { href: `/admin/purchases/${purchase}`, label: "Purchase" }
            : supplier
              ? { href: `/admin/suppliers/${supplier}`, label: "Supplier" }
              : { href: "/admin/supplier-payments", label: "Payments made" }
        }
        title="Pay a supplier"
        description={
          initial.supplier
            ? "Check the amount and how it's applied, then save."
            : "Pick the supplier, enter what you paid, and apply it to their purchases."
        }
      />
      <SupplierPaymentForm initial={initial} />
    </div>
  );
}
