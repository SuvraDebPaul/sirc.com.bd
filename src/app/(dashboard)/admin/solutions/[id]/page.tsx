// src/app/(dashboard)/admin/solutions/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SolutionForm } from "@/components/admin/solution-form";
import { PageHeader } from "@/components/admin/ui";
import { getSolutionForEdit, solutionFormOptions } from "@/lib/admin/solutions";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit solution area" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditSolutionPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/solutions/x"
        back={{ href: "/admin/solutions", label: "Solutions" }}
        title="Edit solution area"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditSolutionView {...props} />
      </Suspense>
    </div>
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
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <SolutionForm
      key={solution.id}
      solution={solution}
      options={options}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
