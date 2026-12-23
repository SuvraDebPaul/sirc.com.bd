// src/app/(dashboard)/admin/refunds/[id]/page.tsx
// One refund: which payment it came out of, its details and history.

import { Banknote, History, PencilLine, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditList } from "@/components/admin/credit-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { DeleteRefund } from "@/components/admin/refund-form";
import { btn, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { DetailList, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { getRefund } from "@/lib/admin/refunds";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Refund" };

export default function RefundPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <RefundView {...props} />
    </Suspense>
  );
}

async function RefundView({ params, searchParams }: Props) {
  const { id } = await params;
  const [r, staff, sp] = await Promise.all([
    getRefund(id),
    requireStaff(),
    searchParams,
  ]);
  if (!r) notFound();
  const activities = await getActivities("REFUND", id);
  const customer = r.kind === "CUSTOMER";
  const money = (n: number) => formatMoney(n, r.currency);
  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Refund saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/refunds", label: "Refunds" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{r.number}</span>
            <Pill tone={customer ? "amber" : "green"}>
              {customer ? "Money out" : "Money in"}
            </Pill>
          </span>
        }
        description={`${r.party.name} · ${money(r.amount)} · ${formatDay(r.date)} · ${r.mode}`}
        actions={
          <Link href={`/admin/refunds/${r.id}/edit`} className={btn}>
            <PencilLine className="size-4" aria-hidden="true" />
            Edit
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel
            title="Paid back out of"
            icon={Banknote}
            description={
              customer
                ? "The customer's payments that weren't used on an invoice."
                : "Your payments to them that weren't used on a purchase."
            }
          >
            <CreditList
              rows={r.allocations.map((a) => ({
                ...a,
                note: customer ? "Payment received" : "Payment made",
                amount: money(a.amount),
              }))}
            />
          </Panel>
          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="REFUND" id={r.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Details" icon={Undo2}>
            <DetailList
              items={[
                {
                  label: customer ? "Customer" : "Supplier",
                  value: (
                    <Link
                      href={`/admin/${customer ? "customers" : "suppliers"}/${r.party.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {r.party.name}
                    </Link>
                  ),
                },
                {
                  label: customer ? "Paid from" : "Paid into",
                  value: r.account?.name,
                },
                {
                  label: "In taka",
                  value:
                    r.currency === TAKA
                      ? null
                      : `${formatPrice(r.amountTaka)} (1 ${r.currency} = ${round2(r.amountTaka / r.amount)})`,
                },
                { label: "Reference", value: r.reference },
                {
                  label: "Notes",
                  value: r.notes ? (
                    <span className="whitespace-pre-line">{r.notes}</span>
                  ) : null,
                },
                { label: "Recorded by", value: r.recordedBy?.name },
                { label: "Recorded", value: formatDateTime(r.createdAt) },
              ]}
            />
          </Panel>
          {staff.role === "ADMIN" ? (
            <Panel title="Delete">
              <DeleteRefund id={r.id} number={r.number} />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins; the money becomes an unused advance again.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
