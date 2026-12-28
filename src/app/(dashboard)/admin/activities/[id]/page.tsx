// src/app/(dashboard)/admin/activities/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActivityForm } from "@/components/admin/activity-form";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import {
  activityFormOptions,
  getActivityForEdit,
} from "@/lib/admin/activities";
import { deleteActivity } from "@/lib/admin/activity-actions";
import { formatDateTime } from "@/lib/admin/format";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit activity" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const published = activity.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/activities", label: "Activities" }}
        title={
          <ContentTitle published={published}>{activity.title}</ContentTitle>
        }
        description={`Last saved ${formatDateTime(activity.updatedAt)}`}
        actions={
          <ContentTools
            noun="activity"
            site={published ? `/activities/${activity.slug}` : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteActivity.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes <strong>{activity.title}</strong> and the
              photos uploaded into it. It can&apos;t be undone.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's on the website now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <ActivityForm key={activity.id} activity={activity} options={options} />
    </div>
  );
}
