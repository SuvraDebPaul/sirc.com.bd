// src/app/(dashboard)/admin/repairs/[id]/edit/page.tsx
// Corrections on a repair job.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { RepairForm } from "@/components/admin/repair-form";
import { PageHeader } from "@/components/admin/ui";
import { repairValues } from "@/lib/admin/repairs";

export const metadata: Metadata = { title: "Edit repair job" };

type Props = { params: Promise<{ id: string }> };

export default function EditRepairPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditRepairView {...props} />
    </Suspense>
  );
}

async function EditRepairView({ params }: Props) {
  const { id } = await params;
  const initial = await repairValues({ id });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/repairs/${id}`, label: initial.number }}
        title={`Edit ${initial.number}`}
        description="To take back a step, use Undo last step on the job's page."
      />
      <RepairForm initial={initial} />
    </div>
  );
}
