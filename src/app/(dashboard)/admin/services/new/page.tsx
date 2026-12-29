// src/app/(dashboard)/admin/services/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { ServiceForm } from "@/components/admin/website/service-form";
import { serviceFormOptions } from "@/lib/admin/website/services";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New service" };

export default function NewServicePage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewServiceView />
    </Suspense>
  );
}

async function NewServiceView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/services", label: "Services" }}
        title="New service"
      />
      <ServiceForm options={await serviceFormOptions()} />
    </div>
  );
}
