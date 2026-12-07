// src/app/(dashboard)/admin/activities/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityForm } from "@/components/admin/activity-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { activityFormOptions } from "@/lib/admin/activities";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New activity" };

export default function NewActivityPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/activities/new"
        back={{ href: "/admin/activities", label: "Activities" }}
        title="New activity"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewActivityView />
      </Suspense>
    </div>
  );
}

async function NewActivityView() {
  const me = await requireStaff();
  const options = await activityFormOptions();
  return <ActivityForm options={options} canDelete={me.role === "ADMIN"} />;
}
