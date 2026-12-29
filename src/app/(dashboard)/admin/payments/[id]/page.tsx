// src/app/(dashboard)/admin/payments/[id]/page.tsx
// One payment received: the money receipt, the invoices it paid, and its history.

import { PencilLine, ReceiptText, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DeletePayment } from "@/components/admin/sales/payment-actions";
import { poDetail } from "@/components/admin/sales/po-panel";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { Pill } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  HeroWhatsApp,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import { btn, card, successNotice } from "@/components/admin/shared/styles";
import { ReceiptSheet } from "@/components/documents/receipt-sheet";
import { openInvoiceCount } from "@/lib/admin/sales/payments";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatDateTime } from "@/lib/admin/shared/format";
import { paymentState } from "@/lib/admin/shared/labels";
import { paymentMessage, whatsappTo } from "@/lib/admin/shared/messages";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { loadReceiptDoc } from "@/lib/payments/document";
import { UUID } from "@/lib/search-params";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Payment received" };

export default function PaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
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

  // An advance can go on an invoice as soon as they have one to pay
  const payable = r.unused > 0 && (await openInvoiceCount(r.customerId)) > 0;
  const state = paymentState({ ...r, refunded: r.refunds.length > 0 });
  const customer = r.from.company || r.from.name;
  const onInvoices = r.allocations.reduce((n, a) => n + a.amount, 0);

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Payment saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/payments", label: "Payments received" }}
        title={customer}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[r.number, r.from.company && r.from.name, r.reference]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={r.from.phone} />
            <HeroWhatsApp
              href={whatsappTo(
                r.from.phone,
                paymentMessage({ ...r, name: r.from.name }, staff.name),
              )}
            />
            <PdfButtons
              href={`/admin/payments/${r.id}/pdf`}
              what="Money Receipt"
              className={heroButton}
            />
            {r.unused > 0 ? (
              <Link
                href={`/admin/refunds/new?customer=${r.customerId}`}
                className={heroButton}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Refund
              </Link>
            ) : null}
            <Link
              href={`/admin/payments/${r.id}/edit`}
              className={payable ? heroPrimary : heroButton}
            >
              {payable ? (
                <ReceiptText className="size-4" aria-hidden="true" />
              ) : (
                <PencilLine className="size-4" aria-hidden="true" />
              )}
              {payable ? "Put on an invoice" : "Edit"}
            </Link>
          </>
        }
        facts={[
          { label: "Received", value: formatPrice(r.amount) },
          { label: "Date", value: formatDay(r.date) },
          { label: "Paid by", value: r.mode },
          r.unused > 0
            ? { label: "Advance left", value: formatPrice(r.unused) }
            : { label: "On invoices", value: formatPrice(onInvoices) },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <div className={card}>
            <ReceiptSheet
              r={r}
              className="rounded-[inherit] border-0 shadow-none"
            />
          </div>

          <Panel title="Notes and history">
            <NotesAndHistory subject="PAYMENT" id={r.id} entries={activities} />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {r.allocations.length ? (
            <Panel title="Invoices it paid" bodyClassName="p-2">
              <DocRows>
                {r.allocations.map((a) => (
                  <DocRow
                    key={a.invoiceId}
                    href={`/admin/invoices/${a.invoiceId}`}
                    title={a.invoiceNumber}
                    note={formatDay(a.invoiceDate)}
                  >
                    <span className="font-semibold tabular-nums">
                      {formatPrice(a.amount)}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}

          {r.refunds.length ? (
            <Panel title="Paid back" bodyClassName="p-2">
              <DocRows>
                {r.refunds.map((f) => (
                  <DocRow
                    key={f.id}
                    href={`/admin/refunds/${f.id}`}
                    title={f.number}
                    note={formatDay(f.date)}
                  >
                    <span className="font-semibold tabular-nums">
                      {formatPrice(f.amount)}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}

          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Customer",
                  value: (
                    <Link
                      href={`/admin/customers/${r.customerId}`}
                      className="hover:text-primary hover:underline"
                    >
                      {customer}
                    </Link>
                  ),
                },
                { label: "Phone", value: r.from.phone },
                poDetail(r.po ?? r.allocations.find((a) => a.po)?.po ?? null),
                { label: "Reference", value: r.reference },
                { label: "Deposited to", value: r.account?.name },
                { label: "Recorded by", value: r.receivedBy?.name },
                { label: "Recorded", value: formatDateTime(r.recordedAt) },
              ]}
            />
          </Panel>

          <Panel title="More">
            <div className="flex flex-wrap gap-2">
              <a
                href={`/admin/payments/${r.id}/pdf?download=1`}
                className={btn}
              >
                <PdfIcon className="size-[18px]" />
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
