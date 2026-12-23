// src/app/(dashboard)/admin/suppliers/[id]/edit/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SupplierForm } from "@/components/admin/supplier-form";
import { PageHeader } from "@/components/admin/ui";
import { supplierValues } from "@/lib/admin/suppliers";

export const metadata: Metadata = { title: "Edit supplier" };

type Props = { params: Promise<{ id: string }> };

export default function EditSupplierPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <EditSupplierView {...props} />
    </Suspense>
  );
}

async function EditSupplierView({ params }: Props) {
  const { id } = await params;
  const initial = await supplierValues(id);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: `/admin/suppliers/${id}`, label: initial.name }}
        title={`Edit ${initial.name}`}
      />
      <SupplierForm initial={initial} />
    </div>
  );
}
