// src/app/(dashboard)/admin/payments/page.tsx
// Payments received: what came in and what isn't used yet, then every payment, newest first.
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterMenu } from "@/components/admin/filter-menu";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PaymentFigures, PaymentLines } from "@/components/admin/payment-list";
import { primary, successNotice } from "@/components/admin/styles";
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
import { getPaymentFigures, listPayments } from "@/lib/admin/payments";
import { dhakaToday } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments received" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function PaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <PaymentsView {...props} />
    </Suspense>
  );
}

async function PaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getPaymentFigures(),
    listPayments({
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
      <h1 className="sr-only">Payments received</h1>
      {sp.deleted ? <p className={successNotice}>Payment deleted.</p> : null}
      <PaymentFigures f={figures} when={when} left={data.left} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/payments"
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
              action="/admin/payments"
              q={q}
              keep={{ mode, when, left }}
              placeholder="Receipt, customer or invoice"
            />
            <FilterMenu
              label="Any date"
              options={[undefined, ...paymentTimes].map((t) => ({
                label: t ? paymentTimeName[t] : "Any date",
                href: hrefWith("/admin/payments", { q, mode, when: t, left }),
                current: t === when,
              }))}
            />
            <FilterMenu
              label="Used or not"
              options={[undefined, "advance"].map((l) => ({
                label: l ? "Advance left" : "Used or not",
                href: hrefWith("/admin/payments", { q, mode, when, left: l }),
                current: l === left,
              }))}
            />
            <Link
              href="/admin/payments/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Record payment
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <PaymentLines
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
                : "Record one from an invoice's page, a customer's page, or here."
            }
          />
        )}

        <Pagination
          base="/admin/payments"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ q, mode, when, left }}
        />
      </ListCard>
    </div>
  );
}
