// src/app/(dashboard)/admin/money/moves/[id]/page.tsx
// One money movement: change it, delete it, and see who recorded it. Admins only.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteMoneyMove, MoneyMoveForm } from "@/components/admin/money-forms";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { Timeline } from "@/components/admin/timeline";
import { PageHeader, Panel } from "@/components/admin/ui";
import { moneyMoveValues } from "@/lib/admin/money";
import { getActivities } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/session";
import { moveInfo } from "@/lib/money/moves";
import { formatDay } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Money record" };

type Props = { params: Promise<{ id: string }> };

export default function MoneyMovePage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <MoneyMoveView {...props} />
    </Suspense>
  );
}

async function MoneyMoveView({ params }: Props) {
  const { id } = await params;
  await requireAdmin();
  const initial = await moneyMoveValues({ id });
  if (!initial) notFound();
  const activities = await getActivities("MONEY_MOVE", id);
  const { label } = moveInfo[initial.kind];
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/money", label: "Money accounts" }}
        title={label}
        description={formatDay(initial.date)}
        actions={<DeleteMoneyMove id={id} label={label} />}
      />
      <MoneyMoveForm initial={initial}>
        <Panel title="History">
          <Timeline entries={activities} />
        </Panel>
      </MoneyMoveForm>
    </div>
  );
}
