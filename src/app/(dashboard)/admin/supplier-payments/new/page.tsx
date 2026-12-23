// src/app/(dashboard)/admin/supplier-payments/new/page.tsx
// Pay a supplier: blank, for a supplier (?supplier=) or one purchase (?purchase=, its balance
// filled in).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SupplierPaymentForm } from "@/components/admin/supplier-payment-form";
import { PageHeader } from "@/components/admin/ui";
import { supplierPaymentValues } from "@/lib/admin/supplier-payments";

export const metadata: Metadata = { title: "Pay a supplier" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewSupplierPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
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
    <div className="mx-auto max-w-4xl">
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
            ? `To ${initial.supplier.label}. Check the amount and how it's applied, then save.`
            : "Pick the supplier, enter what you paid, and apply it to their purchases."
        }
      />
      <SupplierPaymentForm initial={initial} />
    </div>
  );
}
