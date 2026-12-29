// src/app/(dashboard)/admin/repairs/[id]/page.tsx
// One repair job, from receiving the equipment to giving it back.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RepairJobView } from "@/components/admin/after-sales/repair-view";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { successNotice } from "@/components/admin/shared/styles";
import { ReminderBox } from "@/components/admin/todo/todo-forms";
import { getRepair } from "@/lib/admin/after-sales/repairs";
import { quotationSigners } from "@/lib/admin/sales/quotations";
import { getActivities } from "@/lib/admin/shared/activity";
import { reminderFor } from "@/lib/admin/todo/todo";
import { requireStaff } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/dates";
import { loadRepairDoc } from "@/lib/repairs/document";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Repair job" };

export default function RepairPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <RepairPageView {...props} />
    </Suspense>
  );
}

async function RepairPageView({ params, searchParams }: Props) {
  const { id } = await params;
  const r = await getRepair(id);
  if (!r) notFound();
  const [doc, activities, me, staff, reminder, sp] = await Promise.all([
    loadRepairDoc(id),
    getActivities("REPAIR", id),
    requireStaff(),
    quotationSigners(),
    reminderFor("REPAIR", id),
    searchParams,
  ]);
  if (!doc) notFound();
  const taken = Number(sp.saved);
  const today = dhakaToday();
  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? (
        <p className={successNotice}>
          {taken > 1
            ? `${taken} repair jobs saved. They share one receipt.`
            : "Repair job saved."}
        </p>
      ) : null}
      <RepairJobView
        // A new step brings a new form
        key={r.status}
        r={r}
        doc={doc}
        me={me}
        staff={staff}
        today={today}
        history={
          <NotesAndHistory subject="REPAIR" id={id} entries={activities} />
        }
        reminder={
          <ReminderBox
            kind="REPAIR"
            id={id}
            reminder={reminder}
            today={today}
          />
        }
      />
    </div>
  );
}
