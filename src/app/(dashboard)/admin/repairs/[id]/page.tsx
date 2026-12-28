// src/app/(dashboard)/admin/repairs/[id]/page.tsx
// One repair job, from receiving the equipment to giving it back.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { RepairJobView } from "@/components/admin/repair-view";
import { successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { ReminderBox } from "@/components/admin/todo-forms";
import { getActivities } from "@/lib/admin/queries";
import { quotationSigners } from "@/lib/admin/quotations";
import { getRepair } from "@/lib/admin/repairs";
import { reminderFor } from "@/lib/admin/todo";
import { requireStaff } from "@/lib/auth/session";
import { dhakaToday } from "@/lib/quotations/dates";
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
          <>
            <NoteForm subject="REPAIR" id={id} />
            <div className="mt-6 border-t border-border/60 pt-6">
              <Timeline entries={activities} />
            </div>
          </>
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
