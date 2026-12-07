// src/app/(dashboard)/admin/activities/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActivityForm } from "@/components/admin/activity-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import {
  activityFormOptions,
  getActivityForEdit,
} from "@/lib/admin/activities";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit activity" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditActivityPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/activities/x"
        back={{ href: "/admin/activities", label: "Activities" }}
        title="Edit activity"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditActivityView {...props} />
      </Suspense>
    </div>
  );
}

async function EditActivityView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [activity, options] = await Promise.all([
    getActivityForEdit(id),
    activityFormOptions(),
  ]);
  if (!activity) notFound();
  return (
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <ActivityForm
      key={activity.id}
      activity={activity}
      options={options}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
