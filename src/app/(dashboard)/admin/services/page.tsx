// src/app/(dashboard)/admin/services/page.tsx
import { Plus, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentList } from "@/components/admin/content-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { iconByName } from "@/config/category-icons";
import { POST_STATUSES } from "@/lib/admin/posts";
import { listServices } from "@/lib/admin/services";

export const metadata: Metadata = { title: "Services" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ServicesAdminPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Services"
        description="Core services on /solutions, /about and their own pages, in display order. Drafts stay hidden until you publish them."
        actions={
          <Link
            href="/admin/services/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New service
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <ServicesView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function ServicesView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listServices({ status, q });
  return (
    <ContentList
      kind="services"
      noun="service"
      rows={rows.map((s) => ({
        id: s.id,
        name: s.title,
        icon: iconByName(s.icon, Wrench),
        status: s.status,
        meta: `${s.scope.length} scope items · /services/${s.slug}`,
        updatedAt: s.updatedAt,
      }))}
      counts={counts}
      status={status}
      q={q}
      deleted={sp.deleted === "1"}
      searchPlaceholder="Search name or summary"
    />
  );
}
