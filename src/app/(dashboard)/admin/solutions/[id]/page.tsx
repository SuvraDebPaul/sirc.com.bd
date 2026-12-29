// src/app/(dashboard)/admin/solutions/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EditContent } from "@/components/admin/website/edit-content";
import { SolutionForm } from "@/components/admin/website/solution-form";
import { deleteSolution } from "@/lib/admin/website/solution-actions";
import {
  getSolutionForEdit,
  solutionFormOptions,
} from "@/lib/admin/website/solutions";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit solution area" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
  return (
    <EditContent
      list={{ href: "/admin/solutions", label: "Solutions" }}
      noun="solution area"
      item={solution}
      site={`/solutions/${solution.slug}`}
      created={sp.created === "1"}
      live="It's on the website and in the Solutions menu now."
      onDelete={
        me.role === "ADMIN" ? deleteSolution.bind(null, id, false) : undefined
      }
      warning={
        <>
          the photos uploaded into it. It can&apos;t be undone. Links to it from
          industry and service pages are removed too.
        </>
      }
    >
      <SolutionForm key={solution.id} solution={solution} options={options} />
    </EditContent>
  );
}
