// src/app/(dashboard)/admin/services/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ServiceForm } from "@/components/admin/service-form";
import { PageHeader } from "@/components/admin/ui";
import { serviceFormOptions } from "@/lib/admin/services";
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
