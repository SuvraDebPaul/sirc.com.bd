// src/app/(dashboard)/admin/payments/[id]/page.tsx
// One payment received: the money receipt, the invoices it paid, and its history.

import {
  FileText,
  History,
  PencilLine,
  Printer,
  ReceiptText,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { DeletePayment } from "@/components/admin/payment-actions";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, card, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { DetailList, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { loadReceiptDoc } from "@/lib/payments/document";
import { formatDay } from "@/lib/quotations/dates";
import { takaInWords } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";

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
  const facts: [string, string | null][] = [
    ["Payment date", formatDay(r.date)],
    ["Payment mode", r.mode],
    ["Reference#", r.reference],
  ];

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
              <Pill tone="green">Applied</Pill>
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
            <a
              href={`/admin/payments/${r.id}/pdf`}
              target="_blank"
              rel="noopener"
              className={btn}
            >
              <FileText className="size-4" aria-hidden="true" />
              Money receipt
            </a>
            <a
              href={`/admin/payments/${r.id}/pdf?style=pad`}
              target="_blank"
              rel="noopener"
              className={btn}
              title="No letterhead, for printing on the pre-printed pad"
            >
              <Printer className="size-4" aria-hidden="true" />
              Pad print
            </a>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <article className={cn(card, "p-5 text-sm sm:p-8")}>
            <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-5">
              <div className="text-xs leading-relaxed text-muted-foreground">
                <p className="font-heading text-base font-semibold text-foreground">
                  {r.seller.name}
                </p>
                <p>{r.seller.address}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-heading text-2xl font-light tracking-[0.08em]">
                  MONEY RECEIPT
                </p>
                <p className="mt-0.5 font-mono text-[13px] font-semibold">
                  # {r.number}
                </p>
              </div>
            </header>
            <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Received from
                </p>
                <p className="mt-1 text-base font-semibold">
                  {r.from.company || r.from.name}
                </p>
                {r.from.address ? (
                  <p className="whitespace-pre-line">{r.from.address}</p>
                ) : null}
                <p className="text-muted-foreground">
                  {[r.from.phone, r.from.email].filter(Boolean).join(" · ")}
                </p>
              </div>
              <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-2 sm:grid-cols-1 sm:text-right">
                {facts
                  .filter(([, v]) => v)
                  .map(([name, value]) => (
                    <div key={name}>
                      <dt className="text-[11px] text-muted-foreground uppercase">
                        {name}
                      </dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary px-5 py-4 text-primary-foreground">
              <span>Amount received</span>
              <span className="font-heading text-2xl font-semibold tabular-nums">
                {formatPrice(r.amount)}
              </span>
            </div>
            <p className="mt-2 italic">{takaInWords(r.amount)}</p>
            {r.bankCharges ? (
              <p className="mt-1 text-muted-foreground">
                Bank charges deducted: {formatPrice(r.bankCharges)}
              </p>
            ) : null}

            <h2 className="mt-7 text-xs font-semibold tracking-wider text-primary uppercase">
              Payment for
            </h2>
            {r.allocations.length ? (
              <div className="mt-2 overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                    <tr>
                      <th className="px-3 py-2 font-medium">Invoice#</th>
                      <th className="px-3 py-2 font-medium">Invoice date</th>
                      <th className="px-3 py-2 text-right font-medium">
                        Invoice amount
                      </th>
                      <th className="px-3 py-2 text-right font-medium">
                        Payment
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {r.allocations.map((a) => (
                      <tr key={a.invoiceId}>
                        <td className="px-3 py-2">
                          <Link
                            href={`/admin/invoices/${a.invoiceId}`}
                            className="font-mono text-[13px] font-semibold text-primary hover:underline"
                          >
                            {a.invoiceNumber}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {formatDay(a.invoiceDate)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatPrice(a.invoiceTotal)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatPrice(a.amount)}
                        </td>
                      </tr>
                    ))}
                    {r.unused > 0 ? (
                      <tr className="bg-amber-50/50">
                        <td colSpan={3} className="px-3 py-2">
                          Advance, not yet applied to an invoice
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatPrice(r.unused)}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-muted-foreground">
                Received as an advance, not yet applied to an invoice. Edit the
                payment to apply it when the invoice is made.
              </p>
            )}
            {r.notes ? (
              <p className="mt-6 whitespace-pre-line">
                <span className="text-muted-foreground">Notes: </span>
                {r.notes}
              </p>
            ) : null}
          </article>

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
