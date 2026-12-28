// src/app/(dashboard)/admin/warranties/[id]/edit/page.tsx
// Correct a warranty certificate.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { WarrantyForm } from "@/components/admin/warranty-form";
import { quotationSigners } from "@/lib/admin/quotations";
import { warrantyValues } from "@/lib/admin/warranties";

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
