// src/app/(dashboard)/admin/suppliers/[id]/page.tsx
// One supplier: what we owe them, their purchases and payments, contacts and bank details.

import {
  Banknote,
  History,
  Landmark,
  PencilLine,
  ShoppingCart,
  Undo2,
  UserRound,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, primary, successNotice } from "@/components/admin/styles";
import { DeleteSupplier } from "@/components/admin/supplier-form";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  Pill,
  StatusBadge,
} from "@/components/admin/ui";
import { paymentTermName, purchaseStatusName } from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { getSupplier } from "@/lib/admin/suppliers";
import { requireStaff } from "@/lib/auth/session";
import { formatMoney } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Supplier" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SupplierPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <SupplierView {...props} />
    </Suspense>
  );
}

async function SupplierView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [s, activities, staff, sp] = await Promise.all([
    getSupplier(id),
    getActivities("SUPPLIER", id),
    requireStaff(),
    searchParams,
  ]);
  if (!s) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Supplier saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/suppliers", label: "Suppliers" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {s.name}
            {s.isActive ? null : <Pill tone="gray">Switched off</Pill>}
          </span>
        }
        description={[
          s.kind === "LOCAL" ? "Local supplier" : "Import supplier",
          s.country,
          s.currency,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <Link href={`/admin/suppliers/${s.id}/edit`} className={btn}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
            <Link
              href={`/admin/supplier-payments/new?supplier=${s.id}`}
              className={btn}
            >
              <Banknote className="size-4" aria-hidden="true" />
              Pay them
            </Link>
            {s.isActive ? (
              <Link
                href={`/admin/purchases/new?supplier=${s.id}`}
                className={primary}
              >
                <ShoppingCart className="size-4" aria-hidden="true" />
                New purchase
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Balance" icon={Landmark}>
            {s.balances.length ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                {s.balances.map((b) => (
                  <div key={b.currency} className="contents">
                    <div>
                      <dt className="text-xs text-muted-foreground">
                        You owe them ({b.currency})
                      </dt>
                      <dd className="font-heading text-xl font-semibold tabular-nums">
                        {formatMoney(b.owed, b.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">
                        Advance with them ({b.currency})
                      </dt>
                      <dd className="font-heading text-xl font-semibold tabular-nums">
                        {formatMoney(b.advance, b.currency)}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing owed and no advance with them.
              </p>
            )}
            {s.balances.some((b) => b.advance > 0) ? (
              <Link
                href={`/admin/refunds/new?supplier=${s.id}`}
                className={cn(btn, "mt-4")}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                They paid the advance back
              </Link>
            ) : null}
            <p className="mt-3 text-xs text-muted-foreground">
              A purchase counts as owed once its goods or bill have arrived.
            </p>
          </Panel>

          <Panel title="Purchases" icon={ShoppingCart}>
            {s.purchases.length ? (
              <ul className="-my-2 divide-y">
                {s.purchases.map((p) => (
                  <li
                    key={p.id}
                    className="relative flex items-center justify-between gap-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/purchases/${p.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {p.number}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDay(p.orderDate)}
                        {p.billNumber ? ` · bill ${p.billNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
                      <span className="font-medium tabular-nums">
                        {formatMoney(p.total, p.currency)}
                      </span>
                      <StatusBadge
                        status={p.status}
                        label={purchaseStatusName[p.status]}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing bought from them yet.
              </p>
            )}
          </Panel>

          <Panel title="Payments" icon={Banknote}>
            {s.payments.length ? (
              <ul className="-my-2 divide-y">
                {s.payments.map((p) => (
                  <li
                    key={p.id}
                    className="relative flex items-center justify-between gap-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/supplier-payments/${p.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {p.number}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDay(p.date)} · {p.mode}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatMoney(p.amount, p.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No payments to them yet.
              </p>
            )}
          </Panel>

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="SUPPLIER" id={s.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Details" icon={UserRound}>
            <DetailList
              items={[
                {
                  label: "Phone",
                  value: s.phone ? (
                    <a href={`tel:${s.phone}`} className="hover:text-primary">
                      {s.phone}
                    </a>
                  ) : null,
                },
                {
                  label: "Email",
                  value: s.email ? (
                    <a
                      href={`mailto:${s.email}`}
                      className="hover:text-primary"
                    >
                      {s.email}
                    </a>
                  ) : null,
                },
                { label: "Website", value: s.website },
                {
                  label: "Address",
                  value: s.address ? (
                    <span className="whitespace-pre-line">{s.address}</span>
                  ) : null,
                },
                { label: "BIN / tax no.", value: s.taxId },
                {
                  label: "Payment terms",
                  value: paymentTermName(s.paymentTermDays),
                },
                {
                  label: "Remarks",
                  value: s.remarks ? (
                    <span className="whitespace-pre-line">{s.remarks}</span>
                  ) : null,
                },
              ]}
            />
          </Panel>
          {s.people.length ? (
            <Panel title="Contact persons" icon={Users}>
              <ul className="space-y-3 text-sm">
                {s.people.map((p, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: positional list
                  <li key={i}>
                    <p className="font-medium">
                      {p.name}
                      {p.designation ? (
                        <span className="font-normal text-muted-foreground">
                          , {p.designation}
                        </span>
                      ) : null}
                    </p>
                    {p.phone ? (
                      <a
                        href={`tel:${p.phone}`}
                        className="block text-muted-foreground hover:text-primary"
                      >
                        {p.phone}
                      </a>
                    ) : null}
                    {p.email ? (
                      <a
                        href={`mailto:${p.email}`}
                        className="block break-words text-muted-foreground hover:text-primary"
                      >
                        {p.email}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          {s.bankDetails ? (
            <Panel title="Their bank details" icon={Landmark}>
              <p className="text-sm break-words whitespace-pre-line">
                {s.bankDetails}
              </p>
            </Panel>
          ) : null}
          {staff.role === "ADMIN" &&
          !s.purchases.length &&
          !s.payments.length ? (
            <Panel title="Delete">
              <DeleteSupplier id={s.id} name={s.name} />
              <p className="mt-3 text-xs text-muted-foreground">
                Possible while nothing has been bought from them. After that,
                switch them off under Edit.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
