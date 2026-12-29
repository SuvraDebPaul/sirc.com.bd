// src/app/(dashboard)/admin/warranties/[id]/edit/page.tsx
// Correct a warranty certificate.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WarrantyForm } from "@/components/admin/after-sales/warranty-form";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { warrantyValues } from "@/lib/admin/after-sales/warranties";
import { quotationSigners } from "@/lib/admin/sales/quotations";

export const metadata: Metadata = { title: "Edit warranty certificate" };

type Props = { params: Promise<{ id: string }> };

export default function EditWarrantyPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditWarrantyView {...props} />
    </Suspense>
  );
}

async function EditWarrantyView({ params }: Props) {
  const { id } = await params;
  const [initial, signers] = await Promise.all([
    warrantyValues({ id }),
    quotationSigners(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/warranties/${id}`, label: initial.number }}
        title={`Edit ${initial.number}`}
        description={`For ${initial.company || initial.name}`}
      />
      <WarrantyForm initial={initial} signers={signers} />
    </div>
  );
}
