// src/app/(dashboard)/admin/industries/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { IndustryForm } from "@/components/admin/industry-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { industryFormOptions } from "@/lib/admin/industries";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New industry" };

export default function NewIndustryPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewIndustryView />
    </Suspense>
  );
}

async function NewIndustryView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/industries", label: "Industries" }}
        title="New industry"
      />
      <IndustryForm options={await industryFormOptions()} />
    </div>
  );
}
