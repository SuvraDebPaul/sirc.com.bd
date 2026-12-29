// src/app/(dashboard)/admin/invoices/[id]/edit/page.tsx
// Edit an invoice that isn't paid in full or void.

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { QuotationForm } from "@/components/admin/sales/quotation-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { invoiceValues } from "@/lib/admin/sales/invoices";
import { quotationSigners } from "@/lib/admin/sales/quotations";
import { prisma } from "@/lib/prisma";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit invoice" };

type Props = { params: Promise<{ id: string }> };

export default function EditInvoicePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditInvoiceView {...props} />
    </Suspense>
  );
}

async function EditInvoiceView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [initial, signers] = await Promise.all([
    invoiceValues(id),
    quotationSigners(),
  ]);
  if (!initial) {
    const exists = await prisma.invoice.count({ where: { id } });
    if (exists) redirect(`/admin/invoices/${id}`);
    notFound();
  }
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{
          href: `/admin/invoices/${id}`,
          label: initial.number ?? "Invoice",
        }}
        title={`Edit ${initial.number}`}
        description={`For ${initial.company || initial.name}`}
      />
      <QuotationForm initial={initial} signers={signers} />
    </div>
  );
}
