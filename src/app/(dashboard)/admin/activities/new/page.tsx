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
