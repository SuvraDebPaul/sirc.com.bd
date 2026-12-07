// src/app/(dashboard)/admin/industries/page.tsx
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentList } from "@/components/admin/content-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { industryIcon } from "@/config/menus/industries-menu";
import { listIndustries } from "@/lib/admin/industries";
import { POST_STATUSES } from "@/lib/admin/posts";

export const metadata: Metadata = { title: "Industries" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function IndustriesAdminPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Industries"
        description="Industries on /industries and in the Industries menu, in menu order. Drafts stay hidden until you publish them."
        actions={
          <Link
            href="/admin/industries/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New industry
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <IndustriesView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function IndustriesView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listIndustries({ status, q });
  return (
    <ContentList
      kind="industries"
      noun="industry"
      rows={rows.map((i) => ({
        id: i.id,
        name: i.name,
        icon: industryIcon(i.icon),
        status: i.status,
        meta: `${i.products.length} product links · /industries/${i.slug}`,
        updatedAt: i.updatedAt,
      }))}
      counts={counts}
      status={status}
      q={q}
      deleted={sp.deleted === "1"}
      searchPlaceholder="Search name or summary"
    />
  );
}
