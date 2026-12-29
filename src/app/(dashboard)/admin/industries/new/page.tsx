// src/app/(dashboard)/admin/industries/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { IndustryForm } from "@/components/admin/website/industry-form";
import { industryFormOptions } from "@/lib/admin/website/industries";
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
