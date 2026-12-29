// src/app/(dashboard)/admin/solutions/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { splitServiceLine } from "@/config/menus/solutions-menu";
import { listSolutions } from "@/lib/admin/website/solutions";
import { plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Solutions" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SolutionsAdminPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SolutionsView {...props} />
    </Suspense>
  );
}

async function SolutionsView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listSolutions(), searchParams]);
  const on = rows.filter((s) => s.status === "PUBLISHED");
  const jobs = on.flatMap((s) => s.services);
  const bare = jobs.filter((j) => !splitServiceLine(j).text).length;
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Solutions</h1>
      <ContentLines
        kind="solutions"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "solution area" : "solution areas"}
        lead={
          <FigureBox
            label="Jobs you offer"
            value={jobs.length}
            empty={!jobs.length}
          >
            {bare
              ? `${bare} without an explanation`
              : jobs.length
                ? "All explained on their page"
                : "Listed under “What we do”"}
          </FigureBox>
        }
        rows={rows.map((s) => ({
          id: s.id,
          name: s.name,
          path: `/solutions/${s.slug}`,
          published: s.status === "PUBLISHED",
          cover: s.coverImage,
          detail: s.services
            .slice(0, 3)
            .map((j) => splitServiceLine(j).name)
            .join(", "),
          words: s.services,
          missing: s.gaps.map((g) => g.label),
          amount: plural(s.services.length, "job"),
        }))}
      />
    </div>
  );
}
