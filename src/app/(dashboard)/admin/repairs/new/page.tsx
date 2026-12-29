// src/app/(dashboard)/admin/repairs/new/page.tsx
// Taking in equipment for repair, optionally from ?customer=.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RepairForm } from "@/components/admin/after-sales/repair-form";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { repairValues } from "@/lib/admin/after-sales/repairs";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Take in equipment" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewRepairPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewRepairView {...props} />
    </Suspense>
  );
}

async function NewRepairView({ searchParams }: Props) {
  const sp = await searchParams;
  const initial = await repairValues({ customer: one(sp.customer) });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={
          initial.customerId
            ? {
                href: `/admin/customers/${initial.customerId}`,
                label: initial.company || initial.name,
              }
            : { href: "/admin/repairs", label: "Repairs" }
        }
        title="Take in equipment"
        description="Each piece gets its own job number. Everything handed over together goes on one receipt."
      />
      <RepairForm initial={initial} />
    </div>
  );
}
