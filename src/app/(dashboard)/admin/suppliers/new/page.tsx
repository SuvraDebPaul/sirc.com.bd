// src/app/(dashboard)/admin/suppliers/new/page.tsx

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { SupplierForm } from "@/components/admin/purchases/supplier-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { requireStaff } from "@/lib/auth/session";
import { blankSupplier } from "@/lib/purchases/form";
import { getPaymentTerms } from "@/lib/settings";

export const metadata: Metadata = { title: "Add supplier" };

export default function NewSupplierPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewSupplierView />
    </Suspense>
  );
}

async function NewSupplierView() {
  await requireStaff();
  const terms = await getPaymentTerms();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/suppliers", label: "Suppliers" }}
        title="Add supplier"
        description="Only the name is needed. The rest can be filled in later."
      />
      <SupplierForm initial={blankSupplier} terms={terms} />
    </div>
  );
}
