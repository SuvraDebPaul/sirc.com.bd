// src/app/(dashboard)/admin/suppliers/page.tsx
// Who we buy from, here and abroad, and what we owe each of them.

import { Plus, Warehouse } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  Pill,
  SearchBox,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { listSuppliers, supplierViews } from "@/lib/admin/suppliers";
import { formatMoney } from "@/lib/purchases/money";

export const metadata: Metadata = { title: "Suppliers" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SuppliersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <SuppliersView {...props} />
    </Suspense>
  );
}

async function SuppliersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listSuppliers({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const add = (
    <Link href="/admin/suppliers/new" className={primary}>
      <Plus className="size-4" aria-hidden="true" />
      Add supplier
    </Link>
  );
  const filtered = Boolean(q || data.view);

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Supplier deleted.</p> : null}
      <PageHeader
        section="/admin/suppliers"
        title="Suppliers"
        description="Who you buy from, here and abroad, and what you owe them."
        actions={add}
      />
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/suppliers"
          statuses={supplierViews}
          names={{ local: "Local", import: "Import", off: "Switched off" }}
          counts={data.counts}
          current={data.view}
          allCount={data.all}
          q={q}
        />
        <SearchBox
          action="/admin/suppliers"
          q={q}
          status={data.view}
          placeholder="Name, country, phone or email"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Supplier</th>
              <th scope="col">Contact</th>
              <th scope="col" className="text-right">
                Purchases
              </th>
              <th scope="col" className="text-right">
                You owe
              </th>
              <th scope="col" className="text-right">
                Advance with them
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((s) => {
              const owed = s.balances.filter((b) => b.owed > 0);
              const advance = s.balances.filter((b) => b.advance > 0);
              return (
                <tr key={s.id} className="relative">
                  <td>
                    <Link
                      href={`/admin/suppliers/${s.id}`}
                      className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                    >
                      {s.name}
                    </Link>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {s.country || (s.kind === "LOCAL" ? "Local" : "Import")}
                      {s.isActive ? null : <Pill tone="gray">Off</Pill>}
                    </span>
                  </td>
                  <td>
                    {s.main?.name ?? "—"}
                    <span className="block text-xs text-muted-foreground">
                      {s.main?.phone || s.phone || s.main?.email || s.email}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{s.orders}</td>
                  <td className="text-right font-medium whitespace-nowrap tabular-nums">
                    {owed.length
                      ? owed.map((b) => (
                          <span key={b.currency} className="block">
                            {formatMoney(b.owed, b.currency)}
                          </span>
                        ))
                      : "—"}
                  </td>
                  <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                    {advance.length
                      ? advance.map((b) => (
                          <span key={b.currency} className="block">
                            {formatMoney(b.advance, b.currency)}
                          </span>
                        ))
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Warehouse}
          title={filtered ? "No suppliers match" : "No suppliers yet"}
          text={
            filtered
              ? "Try another search or tab."
              : "Add the companies you buy from, then make purchases from them."
          }
          action={filtered ? undefined : add}
        />
      )}
      <Pagination
        base="/admin/suppliers"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, status: data.view }}
      />
    </div>
  );
}
