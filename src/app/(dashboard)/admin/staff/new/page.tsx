// src/app/(dashboard)/admin/staff/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { StaffDetailsForm } from "@/components/admin/staff-forms";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add staff" };

export default function NewStaffPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        back={{ href: "/admin/staff", label: "Staff" }}
        title="Add staff"
        description="You'll get a temporary password to give them. They choose their own when they first sign in."
      />
      {/* Admins only: checked inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewStaffView />
      </Suspense>
    </div>
  );
}

async function NewStaffView() {
  await requireAdmin();
  return (
    <Panel>
      <StaffDetailsForm />
    </Panel>
  );
}
