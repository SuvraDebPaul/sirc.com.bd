// src/app/(dashboard)/admin/backups/page.tsx
// Copies of the whole database: the nightly ones and any made by hand. Admins only.
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  BackupFacts,
  BackupHero,
  BackupList,
} from "@/components/admin/settings/backup-list";
import { getBackups } from "@/lib/admin/settings/backups";

export const metadata: Metadata = { title: "Backups" };
/** Back up now runs from this page. */
export const maxDuration = 300;

export default function BackupsPage() {
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Backups</h1>
      {/* The session (admins only) is read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton cards />}>
        <BackupsView />
      </Suspense>
    </div>
  );
}

async function BackupsView() {
  const data = await getBackups();
  const now = Date.now();
  return (
    <>
      <BackupHero data={data} now={now} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <BackupList rows={data.rows} now={now} />
        <BackupFacts oldLeads={data.oldLeads} />
      </div>
    </>
  );
}
