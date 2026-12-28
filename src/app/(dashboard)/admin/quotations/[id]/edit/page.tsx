// src/app/(dashboard)/admin/quotations/[id]/edit/page.tsx
// Edit a draft or sent quotation. Accepted and declined ones are copied instead.

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { QuotationForm } from "@/components/admin/quotation-form";
import { PageHeader } from "@/components/admin/ui";
import { quotationSigners, quotationValues } from "@/lib/admin/quotations";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Edit quotation" };

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditQuotationPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditQuotationView {...props} />
    </Suspense>
  );
}

async function EditQuotationView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [initial, signers] = await Promise.all([
    quotationValues(id),
    quotationSigners(),
  ]);
  if (!initial) {
    // Exists but can't be edited any more: back to its page
    const exists = await prisma.quotation.count({ where: { id } });
    if (exists) redirect(`/admin/quotations/${id}`);
    notFound();
  }
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{
          href: `/admin/quotations/${id}`,
          label: initial.number ?? "Quotation",
        }}
        title={`Edit ${initial.number}`}
        description={`For ${initial.company || initial.name}`}
      />
      <QuotationForm initial={initial} signers={signers} />
    </div>
  );
}
