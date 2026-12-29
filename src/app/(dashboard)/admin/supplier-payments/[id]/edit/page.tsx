// src/app/(dashboard)/admin/supplier-payments/[id]/edit/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { SupplierPaymentForm } from "@/components/admin/purchases/supplier-payment-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { supplierPaymentValues } from "@/lib/admin/purchases/supplier-payments";

export const metadata: Metadata = { title: "Edit payment" };

type Props = { params: Promise<{ id: string }> };

export default function EditSupplierPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditSupplierPaymentView {...props} />
    </Suspense>
  );
}

async function EditSupplierPaymentView({ params }: Props) {
  const { id } = await params;
  const initial = await supplierPaymentValues({ id });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{
          href: `/admin/supplier-payments/${id}`,
          label: initial.number,
        }}
        title={`Edit ${initial.number}`}
        description={
          initial.supplier ? `To ${initial.supplier.label}` : undefined
        }
      />
      <SupplierPaymentForm initial={initial} />
    </div>
  );
}
