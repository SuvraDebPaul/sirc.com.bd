// src/app/(dashboard)/admin/solutions/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SolutionForm } from "@/components/admin/solution-form";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { deleteSolution } from "@/lib/admin/solution-actions";
import { getSolutionForEdit, solutionFormOptions } from "@/lib/admin/solutions";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit solution area" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditSolutionPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditSolutionView {...props} />
    </Suspense>
  );
}

async function EditSolutionView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [solution, options] = await Promise.all([
    getSolutionForEdit(id),
    solutionFormOptions(),
  ]);
  if (!solution) notFound();
  const published = solution.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/solutions", label: "Solutions" }}
        title={
          <ContentTitle published={published}>{solution.name}</ContentTitle>
        }
        description={`Last saved ${formatDateTime(solution.updatedAt)}`}
        actions={
          <ContentTools
            noun="solution area"
            site={published ? `/solutions/${solution.slug}` : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteSolution.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes <strong>{solution.name}</strong> and the
              photos uploaded into it. It can&apos;t be undone. Links to it from
              industry and service pages are removed too.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's on the website and in the Solutions menu now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <SolutionForm key={solution.id} solution={solution} options={options} />
    </div>
  );
}
