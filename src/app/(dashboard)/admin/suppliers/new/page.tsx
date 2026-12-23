// src/app/(dashboard)/admin/suppliers/new/page.tsx

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SupplierForm } from "@/components/admin/supplier-form";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { blankSupplier } from "@/lib/purchases/form";

export const metadata: Metadata = { title: "Add supplier" };

export default function NewSupplierPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <NewSupplierView />
    </Suspense>
  );
}

async function NewSupplierView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: "/admin/suppliers", label: "Suppliers" }}
        title="Add supplier"
        description="Only the name is needed. The rest can be filled in later."
      />
      <SupplierForm initial={blankSupplier} />
    </div>
  );
}
