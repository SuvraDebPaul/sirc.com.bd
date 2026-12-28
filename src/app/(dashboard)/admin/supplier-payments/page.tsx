// src/app/(dashboard)/admin/supplier-payments/page.tsx
// Payments made: what went out to suppliers and what isn't used yet, then every payment,
// newest first.
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterMenu } from "@/components/admin/filter-menu";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary, successNotice } from "@/components/admin/styles";
import {
  SupplierPaymentFigures,
  SupplierPaymentLines,
} from "@/components/admin/supplier-payment-list";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/ui";
import { paymentTimeName, paymentTimes } from "@/lib/admin/labels";
import {
  getSupplierPaymentFigures,
  listSupplierPayments,
} from "@/lib/admin/supplier-payments";
import { getSupplierFigures } from "@/lib/admin/suppliers";
import { dhakaToday } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments made" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SupplierPaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SupplierPaymentsView {...props} />
    </Suspense>
  );
}

async function SupplierPaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, open, data] = await Promise.all([
    getSupplierPaymentFigures(),
    getSupplierFigures(),
    listSupplierPayments({
      q,
      page: one(sp.page),
      mode: one(sp.mode),
      when: one(sp.when),
      left: one(sp.left),
    }),
  ]);
  const { mode, when } = data;
  const left = data.left ? "advance" : undefined;
  const modes = data.modes.map((m) => m.mode);
  const filtered = Boolean(q || mode || when || left);

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Payments made</h1>
      {sp.deleted ? <p className={successNotice}>Payment deleted.</p> : null}
      <SupplierPaymentFigures
        f={figures}
        open={open}
        when={when}
        left={data.left}
      />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/supplier-payments"
            label="Filter by mode"
            param="mode"
            statuses={modes}
            names={Object.fromEntries(modes.map((m) => [m, m]))}
            counts={Object.fromEntries(
              data.modes.map((m) => [m.mode, m.count]),
            )}
            current={mode}
            q={q}
            keep={{ when, left }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/supplier-payments"
              q={q}
              keep={{ mode, when, left }}
              placeholder="Payment, supplier or purchase"
            />
            <FilterMenu
              label="Any date"
              options={[undefined, ...paymentTimes].map((t) => ({
                label: t ? paymentTimeName[t] : "Any date",
                href: hrefWith("/admin/supplier-payments", {
                  q,
                  mode,
                  when: t,
                  left,
                }),
                current: t === when,
              }))}
            />
            <FilterMenu
              label="Used or not"
              options={[undefined, "advance"].map((l) => ({
                label: l ? "Advance left" : "Used or not",
                href: hrefWith("/admin/supplier-payments", {
                  q,
                  mode,
                  when,
                  left: l,
                }),
                current: l === left,
              }))}
            />
            <Link
              href="/admin/supplier-payments/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Pay a supplier
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <SupplierPaymentLines
            rows={data.rows}
            today={dhakaToday()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No payments match" : "No payments yet"}
            text={
              filtered
                ? "Try another search, mode or date."
                : "Use Pay supplier on a purchase, or record one here."
            }
          />
        )}

        <Pagination
          base="/admin/supplier-payments"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, mode, when, left }}
        />
      </ListCard>
    </div>
  );
}
