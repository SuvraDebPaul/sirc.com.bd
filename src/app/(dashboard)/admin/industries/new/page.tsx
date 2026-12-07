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
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/industries/new"
        back={{ href: "/admin/industries", label: "Industries" }}
        title="New industry"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewIndustryView />
      </Suspense>
    </div>
  );
}

async function NewIndustryView() {
  const me = await requireStaff();
  const options = await industryFormOptions();
  return <IndustryForm options={options} canDelete={me.role === "ADMIN"} />;
}
