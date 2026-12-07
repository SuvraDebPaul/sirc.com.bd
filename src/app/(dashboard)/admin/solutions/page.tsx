// src/app/(dashboard)/admin/solutions/page.tsx
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentList } from "@/components/admin/content-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { solutionIcon } from "@/config/menus/solutions-menu";
import { POST_STATUSES } from "@/lib/admin/posts";
import { listSolutions } from "@/lib/admin/solutions";

export const metadata: Metadata = { title: "Solutions" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SolutionsAdminPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Solutions"
        description="Solution areas on /solutions and in the Solutions menu, in menu order. Drafts stay hidden until you publish them."
        actions={
          <Link
            href="/admin/solutions/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New solution area
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <SolutionsView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function SolutionsView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listSolutions({ status, q });
  return (
    <ContentList
      kind="solutions"
      noun="solution area"
      rows={rows.map((s) => ({
        id: s.id,
        name: s.name,
        icon: solutionIcon(s.icon),
        status: s.status,
        meta: `${s.services.length} services · /solutions/${s.slug}`,
        updatedAt: s.updatedAt,
      }))}
      counts={counts}
      status={status}
      q={q}
      deleted={sp.deleted === "1"}
      searchPlaceholder="Search name, summary or service"
    />
  );
}
