// src/app/(dashboard)/admin/warranties/page.tsx
// Warranty certificates, newest first, and the challans that still need one.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  WarrantyFigures,
  WarrantyLines,
  WarrantyToDo,
} from "@/components/admin/after-sales/warranty-list";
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
  getWarrantyFigures,
  listWarranties,
  RECENT_DAYS,
  warrantyShows,
} from "@/lib/admin/after-sales/warranties";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Warranties" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const tabs = ["TODO", ...warrantyShows] as const;

export default function WarrantiesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <WarrantiesView {...props} />
    </Suspense>
  );
}

async function WarrantiesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getWarrantyFigures(),
    listWarranties({ q, page: one(sp.page), status: one(sp.status) }),
  ]);
  const toDo = one(sp.status) === "TODO";
  const status = toDo ? "TODO" : data.show;
  const today = dhakaToday();

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Warranties</h1>
      <WarrantyFigures f={figures} status={status} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/warranties"
            statuses={tabs}
            names={{
              TODO: "To make",
              PRODUCT: "Products",
              REPAIR: "Repairs",
              ENDING: "Ending soon",
              ENDED: "Ended",
              VOID: "Void",
            }}
            counts={{ ...data.counts, TODO: figures.toDo.length }}
            allCount={data.all}
            current={status}
            q={q}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/warranties"
              q={q}
              status={data.show}
              placeholder="Serial number, certificate, customer or product"
            />
            <Link
              href="/admin/warranties/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Repair warranty
            </Link>
          </div>
        </ListToolbar>

        {toDo ? (
          figures.toDo.length ? (
            <WarrantyToDo rows={figures.toDo} today={today} />
          ) : (
            <EmptyState
              title="Nothing to make"
              text={`Every serial number delivered in the last ${RECENT_DAYS} days has its certificate.`}
            />
          )
        ) : data.rows.length ? (
          <WarrantyLines
            rows={data.rows}
            today={today}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={
              q || status ? "No certificates match" : "No certificates yet"
            }
            text={
              q || status
                ? "Try another search or tab."
                : "Product certificates are made on the delivery challan, for its serial numbers. For equipment you repaired, use Repair warranty."
            }
          />
        )}

        {toDo ? null : (
          <Pagination
            base="/admin/warranties"
            page={data.page}
            pages={data.pages}
            total={data.total}
            query={{ q, status }}
          />
        )}
      </ListCard>
    </div>
  );
}
