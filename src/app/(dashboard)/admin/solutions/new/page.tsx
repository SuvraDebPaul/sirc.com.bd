// src/app/(dashboard)/admin/solutions/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SolutionForm } from "@/components/admin/solution-form";
import { PageHeader } from "@/components/admin/ui";
import { solutionFormOptions } from "@/lib/admin/solutions";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New solution area" };

export default function NewSolutionPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/solutions/new"
        back={{ href: "/admin/solutions", label: "Solutions" }}
        title="New solution area"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewSolutionView />
      </Suspense>
    </div>
  );
}

async function NewSolutionView() {
  const me = await requireStaff();
  const options = await solutionFormOptions();
  return <SolutionForm options={options} canDelete={me.role === "ADMIN"} />;
}
