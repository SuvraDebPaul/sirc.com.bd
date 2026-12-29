// src/app/(dashboard)/admin/leads/[id]/edit/page.tsx
// Correct a quote request: contact details, what they asked for, salesperson.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { LeadForm } from "@/components/admin/sales/lead-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { leadFormOptions, leadFormValues } from "@/lib/admin/sales/leads";

export const metadata: Metadata = { title: "Edit lead" };

type Props = { params: Promise<{ id: string }> };

export default function EditLeadPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditLeadView {...props} />
    </Suspense>
  );
}

async function EditLeadView({ params }: Props) {
  const { id } = await params;
  const [initial, options] = await Promise.all([
    leadFormValues({ id }),
    leadFormOptions(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        section="/admin/leads/x"
        back={{
          href: `/admin/leads/${id}`,
          label: initial.reference ?? "Lead",
        }}
        title={`Edit ${initial.reference}`}
        description={`From ${initial.company || initial.name}`}
      />
      <LeadForm initial={initial} options={options} />
    </div>
  );
}
