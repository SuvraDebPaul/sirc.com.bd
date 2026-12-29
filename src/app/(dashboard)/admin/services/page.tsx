// src/app/(dashboard)/admin/services/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { listServices } from "@/lib/admin/website/services";
import { plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Services" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ServicesAdminPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ServicesView {...props} />
    </Suspense>
  );
}

async function ServicesView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listServices(), searchParams]);
  const on = rows.filter((s) => s.status === "PUBLISHED");
  const answered = on.reduce((n, s) => n + s.questions.length, 0);
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Services</h1>
      <ContentLines
        kind="services"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "service" : "services"}
        lead={
          <FigureBox
            label="Questions answered"
            value={answered}
            empty={!answered}
          >
            Google can show them too
          </FigureBox>
        }
        rows={rows.map((s) => ({
          id: s.id,
          name: s.title,
          path: `/services/${s.slug}`,
          published: s.status === "PUBLISHED",
          cover: s.coverImage,
          detail: s.summary,
          words: [...s.scope, ...s.questions.map((q) => q.title)],
          missing: s.gaps.map((g) => g.label),
          amount: plural(s.questions.length, "question"),
        }))}
      />
    </div>
  );
}
