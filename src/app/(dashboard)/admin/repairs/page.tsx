// src/app/(dashboard)/admin/repairs/page.tsx
// Equipment in for repair, by where it stands.
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { RepairFigures, RepairLines } from "@/components/admin/repair-list";
import { primary } from "@/components/admin/styles";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/ui";
import { getRepairFigures, listRepairs, repairTabs } from "@/lib/admin/repairs";
import { dhakaToday } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Repairs" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function RepairsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <RepairsView {...props} />
    </Suspense>
  );
}

async function RepairsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getRepairFigures(),
    listRepairs({ q, page: one(sp.page), status: one(sp.status) }),
  ]);
  const status = data.late ? "LATE" : data.show;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Repairs</h1>
      <RepairFigures f={figures} status={status} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/repairs"
            statuses={repairTabs}
            names={{
              CHECK: "To check",
              QUOTE: "To quote",
              ANSWER: "Price sent",
              REPAIR: "To repair",
              RETURN: "To return",
              RETURNED: "Returned",
            }}
            counts={data.counts}
            allCount={data.all}
            current={data.show}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/repairs"
              q={q}
              status={status}
              placeholder="Job, serial number, customer or equipment"
            />
            <Link href="/admin/repairs/new" className={cn(primary, "shrink-0")}>
              <Plus className="size-4" aria-hidden="true" />
              Take in equipment
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <RepairLines
            rows={data.rows}
            today={dhakaToday()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={q || status ? "No repair jobs match" : "No repair jobs yet"}
            text={
              q || status
                ? "Try another search or tab."
                : "When a customer leaves equipment for repair, take it in here. You get a receipt for them to keep."
            }
          />
        )}

        <Pagination
          base="/admin/repairs"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, status }}
        />
      </ListCard>
    </div>
  );
}
