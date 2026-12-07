// src/app/(dashboard)/admin/settings/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/admin/ui";
import { getSettingsForEdit } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/settings"
        title="Settings"
        description="Business details and delivery charges used across the website."
      />
      {/* The session (admins only) is read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <SettingsView />
      </Suspense>
    </div>
  );
}

async function SettingsView() {
  const values = await getSettingsForEdit();
  return <SettingsForm values={values} />;
}
