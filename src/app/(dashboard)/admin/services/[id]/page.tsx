// src/app/(dashboard)/admin/services/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ServiceForm } from "@/components/admin/service-form";
import { PageHeader } from "@/components/admin/ui";
import { getServiceForEdit, serviceFormOptions } from "@/lib/admin/services";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit service" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditServicePage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/services/x"
        back={{ href: "/admin/services", label: "Services" }}
        title="Edit service"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditServiceView {...props} />
      </Suspense>
    </div>
  );
}

async function EditServiceView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [service, options] = await Promise.all([
    getServiceForEdit(id),
    serviceFormOptions(),
  ]);
  if (!service) notFound();
  return (
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <ServiceForm
      key={service.id}
      service={service}
      options={options}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
