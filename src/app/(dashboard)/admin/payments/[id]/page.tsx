// src/app/(dashboard)/admin/payments/[id]/page.tsx
// One payment received: the money receipt, the invoices it paid, and its history.

import {
  FileText,
  History,
  PencilLine,
  ReceiptText,
  Undo2,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditList } from "@/components/admin/credit-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { DeletePayment } from "@/components/admin/payment-actions";
import { poDetail } from "@/components/admin/po-panel";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  PdfButtons,
  Pill,
} from "@/components/admin/ui";
import { ReceiptSheet } from "@/components/quotations/receipt-sheet";
import { formatDateTime } from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { loadReceiptDoc } from "@/lib/payments/document";
import { formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Payment received" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PaymentView {...props} />
    </Suspense>
  );
}

async function PaymentView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [r, activities, staff, sp] = await Promise.all([
    loadReceiptDoc(id),
    getActivities("PAYMENT", id),
    requireStaff(),
    searchParams,
  ]);
  if (!r) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Payment saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/payments", label: "Payments received" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{r.number}</span>
            {r.unused > 0 ? (
              <Pill tone="amber">{formatPrice(r.unused)} advance</Pill>
            ) : (
              <Pill tone={r.refunds.length ? "gray" : "green"}>
                {r.refunds.length
                  ? r.allocations.length
                    ? "Applied and refunded"
                    : "Refunded"
                  : "Applied"}
              </Pill>
            )}
          </span>
        }
        description={`${r.from.company || r.from.name} · ${formatPrice(r.amount)} · ${formatDay(r.date)} · ${r.mode}`}
        actions={
          <>
            <Link href={`/admin/payments/${r.id}/edit`} className={btn}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
            {r.unused > 0 ? (
              <Link
                href={`/admin/refunds/new?customer=${r.customerId}`}
                className={btn}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Refund
              </Link>
            ) : null}
            <PdfButtons href={`/admin/payments/${r.id}/pdf`} />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <ReceiptSheet r={r} />

          {r.refunds.length ? (
            <Panel title="Paid back" icon={Undo2}>
              <CreditList
                rows={r.refunds.map((f) => ({
                  ...f,
                  href: `/admin/refunds/${f.id}`,
                  amount: formatPrice(f.amount),
                }))}
              />
            </Panel>
          ) : null}

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="PAYMENT" id={r.id} />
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
                  label: "Customer",
                  value: (
                    <Link
                      href={`/admin/customers/${r.customerId}`}
                      className="hover:text-primary hover:underline"
                    >
                      {r.from.company || r.from.name}
                    </Link>
                  ),
                },
                poDetail(r.po ?? r.allocations.find((a) => a.po)?.po ?? null),
                { label: "Deposited to", value: r.account?.name },
                { label: "Recorded by", value: r.receivedBy?.name },
                { label: "Recorded", value: formatDateTime(r.recordedAt) },
              ]}
            />
          </Panel>
          <Panel title="Receipt" icon={ReceiptText}>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/admin/payments/${r.id}/pdf?download=1`}
                className={btn}
              >
                <FileText className="size-4" aria-hidden="true" />
                Download PDF
              </a>
              {staff.role === "ADMIN" ? (
                <DeletePayment
                  id={r.id}
                  number={r.number}
                  invoices={r.allocations.map((a) => a.invoiceNumber)}
                />
              ) : null}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Only admins can delete a payment; the invoices it paid become
              unpaid again.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
