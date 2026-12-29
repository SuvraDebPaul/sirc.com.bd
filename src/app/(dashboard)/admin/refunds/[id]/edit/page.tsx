// src/app/(dashboard)/admin/refunds/[id]/edit/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { RefundForm } from "@/components/admin/sales/refund-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { refundValues } from "@/lib/admin/sales/refunds";

export const metadata: Metadata = { title: "Edit refund" };

type Props = { params: Promise<{ id: string }> };

export default function EditRefundPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditRefundView {...props} />
    </Suspense>
  );
}

async function EditRefundView({ params }: Props) {
  const { id } = await params;
  const initial = await refundValues({ id });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/refunds/${id}`, label: initial.number }}
        title={`Edit ${initial.number}`}
        description={`${initial.kind === "CUSTOMER" ? "To" : "From"} ${initial.party.name}`}
      />
      <RefundForm initial={initial} />
    </div>
  );
}
