// src/app/(dashboard)/admin/activities/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { ActivityForm } from "@/components/admin/website/activity-form";
import { EditContent } from "@/components/admin/website/edit-content";
import {
  activityFormOptions,
  getActivityForEdit,
} from "@/lib/admin/website/activities";
import { deleteActivity } from "@/lib/admin/website/activity-actions";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit activity" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function EditActivityPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditActivityView {...props} />
    </Suspense>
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
    <EditContent
      list={{ href: "/admin/activities", label: "Activities" }}
      noun="activity"
      item={{ ...activity, name: activity.title }}
      site={`/activities/${activity.slug}`}
      created={sp.created === "1"}
      live="It's on the website now."
      onDelete={
        me.role === "ADMIN" ? deleteActivity.bind(null, id, false) : undefined
      }
      warning={<>the photos uploaded into it. It can&apos;t be undone.</>}
    >
      <ActivityForm key={activity.id} activity={activity} options={options} />
    </EditContent>
  );
}
