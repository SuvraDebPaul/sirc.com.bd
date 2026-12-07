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
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/services/new"
        back={{ href: "/admin/services", label: "Services" }}
        title="New service"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewServiceView />
      </Suspense>
    </div>
  );
}

async function NewServiceView() {
  const me = await requireStaff();
  const options = await serviceFormOptions();
  return <ServiceForm options={options} canDelete={me.role === "ADMIN"} />;
}
