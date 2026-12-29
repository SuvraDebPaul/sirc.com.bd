// src/app/(dashboard)/admin/purchases/[id]/edit/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PurchaseForm } from "@/components/admin/purchases/purchase-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { purchaseValues } from "@/lib/admin/purchases/purchases";
import { quotationSigners } from "@/lib/admin/sales/quotations";

export const metadata: Metadata = { title: "Edit purchase" };

type Props = { params: Promise<{ id: string }> };

export default function EditPurchasePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditPurchaseView {...props} />
    </Suspense>
  );
}

async function EditPurchaseView({ params }: Props) {
  const { id } = await params;
  const [initial, signers] = await Promise.all([
    purchaseValues(id),
    quotationSigners(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{
          href: `/admin/purchases/${id}`,
          label: initial.number ?? "Purchase",
        }}
        title={`Edit ${initial.number}`}
        description={
          initial.supplier ? `From ${initial.supplier.name}` : undefined
        }
      />
      <PurchaseForm initial={initial} signers={signers} />
    </div>
  );
}
