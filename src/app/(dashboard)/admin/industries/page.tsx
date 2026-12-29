// src/app/(dashboard)/admin/industries/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { listIndustries } from "@/lib/admin/website/industries";
import { plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Industries" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function IndustriesAdminPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <IndustriesView {...props} />
    </Suspense>
  );
}

async function IndustriesView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([
    listIndustries(),
    searchParams,
  ]);
  const on = rows.filter((i) => i.status === "PUBLISHED");
  const needs = on.reduce((n, i) => n + i.needs.length, 0);
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Industries</h1>
      <ContentLines
        kind="industries"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "industry" : "industries"}
        lead={
          <FigureBox label="Needs you cover" value={needs} empty={!needs}>
            Listed under “Where we help”
          </FigureBox>
        }
        rows={rows.map((i) => ({
          id: i.id,
          name: i.name,
          path: `/industries/${i.slug}`,
          published: i.status === "PUBLISHED",
          cover: i.coverImage,
          detail: i.needs.map((n) => n.title).join(", ") || i.summary,
          words: [i.summary, ...i.needs.map((n) => n.title)],
          missing: i.gaps.map((g) => g.label),
          amount: plural(i.products.length, "instrument link"),
        }))}
      />
    </div>
  );
}
