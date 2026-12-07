// src/app/(dashboard)/admin/activities/page.tsx
import { HardHat, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentList } from "@/components/admin/content-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { listActivities } from "@/lib/admin/activities";
import { POST_STATUSES } from "@/lib/admin/posts";

export const metadata: Metadata = { title: "Activities" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ActivitiesAdminPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Activities"
        description="Field work on /activities and in the Resources menu, in display order. Drafts stay hidden until you publish them."
        actions={
          <Link
            href="/admin/activities/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New activity
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <ActivitiesView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function ActivitiesView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listActivities({ status, q });
  return (
    <ContentList
      kind="activities"
      noun="activity"
      rows={rows.map((a) => ({
        id: a.id,
        name: a.title,
        icon: HardHat,
        status: a.status,
        meta: [a.kind, `/activities/${a.slug}`].filter(Boolean).join(" · "),
        updatedAt: a.updatedAt,
      }))}
      counts={counts}
      status={status}
      q={q}
      deleted={sp.deleted === "1"}
      searchPlaceholder="Search title, label or summary"
    />
  );
}
