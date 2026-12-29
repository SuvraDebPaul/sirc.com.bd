// src/app/(dashboard)/admin/activities/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { ActivityForm } from "@/components/admin/website/activity-form";
import { activityFormOptions } from "@/lib/admin/website/activities";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New activity" };

export default function NewActivityPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewActivityView />
    </Suspense>
  );
}

async function NewActivityView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/activities", label: "Activities" }}
        title="New activity"
      />
      <ActivityForm options={await activityFormOptions()} />
    </div>
  );
}
