// src/app/(dashboard)/admin/solutions/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { SolutionForm } from "@/components/admin/website/solution-form";
import { solutionFormOptions } from "@/lib/admin/website/solutions";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New solution area" };

export default function NewSolutionPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewSolutionView />
    </Suspense>
  );
}

async function NewSolutionView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/solutions", label: "Solutions" }}
        title="New solution area"
      />
      <SolutionForm options={await solutionFormOptions()} />
    </div>
  );
}
