// src/app/(dashboard)/admin/suppliers/[id]/edit/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { SupplierForm } from "@/components/admin/purchases/supplier-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { supplierValues } from "@/lib/admin/purchases/suppliers";
import { getPaymentTerms } from "@/lib/settings";

export const metadata: Metadata = { title: "Edit supplier" };

type Props = { params: Promise<{ id: string }> };

export default function EditSupplierPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditSupplierView {...props} />
    </Suspense>
  );
}

async function EditSupplierView({ params }: Props) {
  const { id } = await params;
  const [initial, terms] = await Promise.all([
    supplierValues(id),
    getPaymentTerms(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/suppliers/${id}`, label: initial.name }}
        title={`Edit ${initial.name}`}
      />
      <SupplierForm initial={initial} terms={terms} />
    </div>
  );
}
