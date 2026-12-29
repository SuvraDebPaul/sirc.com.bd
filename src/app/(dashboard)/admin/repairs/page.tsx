// src/app/(dashboard)/admin/repairs/page.tsx
// Equipment in for repair, by where it stands.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  RepairFigures,
  RepairLines,
} from "@/components/admin/after-sales/repair-list";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { primary } from "@/components/admin/shared/styles";
import {
  getRepairFigures,
  listRepairs,
  repairTabs,
} from "@/lib/admin/after-sales/repairs";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Repairs" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
