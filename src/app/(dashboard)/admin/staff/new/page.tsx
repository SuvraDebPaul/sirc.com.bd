// src/app/(dashboard)/admin/staff/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { NewStaffForm } from "@/components/admin/settings/staff-forms";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add staff" };

export default function NewStaffPage() {
  // Admins only: checked inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewStaffView />
    </Suspense>
  );
}

async function NewStaffView() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        section="/admin/staff/new"
        back={{ href: "/admin/staff", label: "Staff" }}
        title="Add staff"
      />
      <NewStaffForm />
    </div>
  );
}
