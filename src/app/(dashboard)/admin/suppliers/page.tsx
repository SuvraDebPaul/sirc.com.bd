// src/app/(dashboard)/admin/suppliers/page.tsx
// Suppliers: what you owe, what's on the way and what's paid ahead, then everyone by name.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  SupplierFigures,
  SupplierLines,
} from "@/components/admin/purchases/supplier-list";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { primary, successNotice } from "@/components/admin/shared/styles";
import {
  getSupplierFigures,
  listSuppliers,
  supplierShowName,
  supplierShows,
  supplierViews,
} from "@/lib/admin/purchases/suppliers";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Suppliers" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SuppliersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SuppliersView {...props} />
    </Suspense>
  );
}

async function SuppliersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getSupplierFigures(),
    listSuppliers({
      q,
      page: one(sp.page),
      status: one(sp.status),
      show: one(sp.show),
    }),
  ]);
  const { view, show } = data;
  const filtered = Boolean(q || view || show);
  const { local, import: abroad, off } = figures.counts;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Suppliers</h1>
      {sp.deleted ? <p className={successNotice}>Supplier deleted.</p> : null}
      <SupplierFigures f={figures} show={view ? undefined : show} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/suppliers"
            label="Filter by type"
            statuses={supplierViews}
            names={{ local: "Local", import: "Import", off: "Switched off" }}
            counts={figures.counts}
            allCount={local + abroad + off}
            current={view}
            q={q}
            keep={{ show }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/suppliers"
              q={q}
              status={view}
              keep={{ show }}
              placeholder="Name, country, phone or email"
            />
            <FilterMenu
              label="Everyone"
              options={[undefined, ...supplierShows].map((s) => ({
                label: s ? supplierShowName[s] : "Everyone",
                href: hrefWith("/admin/suppliers", {
                  status: view,
                  q,
                  show: s,
                }),
                current: s === show,
              }))}
            />
            <Link
              href="/admin/suppliers/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add supplier
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <SupplierLines rows={data.rows} sender={figures.staff.name} />
        ) : (
          <EmptyState
            title={filtered ? "No suppliers match" : "No suppliers yet"}
            text={
              filtered
                ? "Try another search, tab or filter."
                : "Add the companies you buy from, then make purchases from them."
            }
          />
        )}

        <Pagination
          base="/admin/suppliers"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status: view, q, show }}
        />
      </ListCard>
    </div>
  );
}
