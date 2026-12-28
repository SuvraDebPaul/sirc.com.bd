// src/app/(dashboard)/admin/warranties/new/page.tsx
// A repair warranty certificate, optionally for ?repair= (a finished repair
// job) or ?customer=. Product ones are made on their
// delivery challan.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { WarrantyForm } from "@/components/admin/warranty-form";
import { quotationSigners } from "@/lib/admin/quotations";
import { warrantyValues } from "@/lib/admin/warranties";

export const metadata: Metadata = { title: "New repair warranty" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewWarrantyPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewWarrantyView {...props} />
    </Suspense>
  );
}

async function NewWarrantyView({ searchParams }: Props) {
  const sp = await searchParams;
  const repair = one(sp.repair);
  const [initial, signers] = await Promise.all([
    warrantyValues({
      customer: one(sp.customer),
      repair,
    }),
    quotationSigners(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={
          initial.repairJobId
            ? {
                href: `/admin/repairs/${initial.repairJobId}`,
                label: `Repair job ${initial.jobRef}`,
              }
            : initial.customerId
              ? {
                  href: `/admin/customers/${initial.customerId}`,
                  label: initial.company || initial.name,
                }
              : { href: "/admin/warranties", label: "Warranties" }
        }
        title="New repair warranty"
        description="For equipment you repaired. For goods you sold, make the certificate on their delivery challan."
      />
      <WarrantyForm initial={initial} signers={signers} />
    </div>
  );
}
