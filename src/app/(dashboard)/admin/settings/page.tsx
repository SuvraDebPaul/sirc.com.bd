// src/app/(dashboard)/admin/settings/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { SettingsForm } from "@/components/admin/settings/settings-form";
import { getSettingsForEdit } from "@/lib/admin/settings/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Settings</h1>
      {/* The session (admins only) is read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton cards />}>
        <SettingsView />
      </Suspense>
    </div>
  );
}

async function SettingsView() {
  const values = await getSettingsForEdit();
  return <SettingsForm values={values} />;
}
