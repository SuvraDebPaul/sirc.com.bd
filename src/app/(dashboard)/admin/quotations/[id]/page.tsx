// src/app/(dashboard)/admin/quotations/[id]/page.tsx
// One quotation: the document as the customer sees it, ways to send it, the customer's
// answer, turning it into an order, and its history.

import {
  AlarmClock,
  Eye,
  History,
  Link2,
  PencilLine,
  ReceiptText,
  Send,
  ShoppingBag,
  ThumbsUp,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PoPanel } from "@/components/admin/po-panel";
import {
  ConvertToOrder,
  CopyAndDelete,
  OutcomeButtons,
  ShareTools,
} from "@/components/admin/quotation-actions";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, primary, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { ReminderBox } from "@/components/admin/todo-forms";
import {
  DetailList,
  OriginWarning,
  PageHeader,
  Panel,
  PdfButtons,
  StatusBadge,
} from "@/components/admin/ui";
import { QuotationSheet } from "@/components/quotations/quotation-sheet";
import { districts } from "@/config/commerce";
import { formatAgo, formatDateTime, whatsappTo } from "@/lib/admin/format";
import {
  invoiceState,
  invoiceStatusName,
  leadStatusName,
  orderStatusName,
  quotationEditable,
  quotationState,
  quotationStatusName,
} from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { getQuotation } from "@/lib/admin/quotations";
import { reminderFor } from "@/lib/admin/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { toPo } from "@/lib/customer-po/po";
import { quotationUrl } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { loadQuotationDoc } from "@/lib/quotations/document";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Quotation" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function QuotationPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <QuotationView {...props} />
    </Suspense>
  );
}

async function QuotationView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [q, doc, activities, staff, reminder, sp] = await Promise.all([
    getQuotation(id),
    loadQuotationDoc({ id }),
    getActivities("QUOTATION", id),
    requireStaff(),
    reminderFor("QUOTATION", id),
    searchParams,
  ]);
  if (!q || !doc) notFound();

  const state = quotationState(q.status, q.validUntil);
  const editable = q.status === "DRAFT" || q.status === "SENT";
  const canEdit = quotationEditable({
    ...q,
    _count: { invoices: q.invoices.length },
  });
  const link = quotationUrl(q.publicToken);
  const whatsapp = whatsappTo(
    q.phone,
    `Dear ${q.name}, please find our quotation ${q.number} for ${formatPrice(q.total)} (valid until ${formatDay(q.validUntil)}). You can view, download and accept it here: ${link}\n\n${doc.seller.name}`,
  );
  const district =
    districts.find((d) =>
      `${q.address ?? ""}`.toLowerCase().includes(d.toLowerCase()),
    ) ?? "";

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Quotation saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/quotations", label: "Quotations" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{q.number}</span>
            <StatusBadge
              status={state}
              label={q.order ? "Ordered" : quotationStatusName[state]}
            />
          </span>
        }
        description={`${q.company || q.name} · ${formatPrice(q.total)} · valid until ${formatDay(q.validUntil)}`}
        actions={
          <>
            <PdfButtons href={`/admin/quotations/${q.id}/pdf`} />
            {q.status === "SENT" ||
            q.status === "ACCEPTED" ||
            q.status === "INVOICED" ? (
              <Link
                href={`/admin/invoices/new?quotation=${q.id}`}
                className={q.invoices.length ? btn : primary}
              >
                <ReceiptText className="size-4" aria-hidden="true" />
                {q.invoices.length ? "Another invoice" : "Convert to invoice"}
              </Link>
            ) : null}
            {canEdit ? (
              <Link href={`/admin/quotations/${q.id}/edit`} className={btn}>
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
          </>
        }
      />

      <DealFlowPanel anchor={{ quotation: q.id }} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <QuotationSheet q={doc} />

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="QUOTATION" id={q.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          {editable ? (
            <Panel
              title={
                q.status === "DRAFT" ? "Send to the customer" : "Send again"
              }
              icon={Send}
              description={
                q.status === "DRAFT"
                  ? "It's a draft: the customer hasn't seen it yet."
                  : q.sentAt
                    ? `Sent ${formatAgo(q.sentAt)}.`
                    : undefined
              }
            >
              <OriginWarning
                items={doc.items}
                editHref={`/admin/quotations/${q.id}/edit`}
              />
              <ShareTools
                id={q.id}
                draft={q.status === "DRAFT"}
                email={q.email}
                mailReady={mailConfigured()}
                link={link}
                pdfHref={`/admin/quotations/${q.id}/pdf?download=1`}
                whatsappHref={whatsapp}
              />
            </Panel>
          ) : null}

          {q.invoices.length ? (
            <Panel title="Invoices" icon={ReceiptText}>
              <ul className="divide-y">
                {q.invoices.map((inv) => {
                  const st = invoiceState(inv.status, inv.dueDate);
                  return (
                    <li
                      key={inv.id}
                      className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <Link
                        href={`/admin/invoices/${inv.id}`}
                        className="font-mono text-[13px] font-semibold text-primary hover:underline"
                      >
                        {inv.number}
                      </Link>
                      <span className="text-sm tabular-nums">
                        {formatPrice(inv.total)}
                      </span>
                      <StatusBadge status={st} label={invoiceStatusName[st]} />
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          {q.order || q.customerPo ? (
            <PoPanel
              quotationId={q.id}
              po={toPo(q.customerPo)}
              canDelete={staff.role === "ADMIN"}
            />
          ) : null}
          {q.order ? (
            <Panel title="Sales order" icon={ShoppingBag}>
              <div className="flex items-center justify-between gap-3">
                <Link
                  href={`/admin/orders/${q.order.id}`}
                  className="font-mono text-[13px] font-semibold text-primary hover:underline"
                >
                  {q.order.number}
                </Link>
                <StatusBadge
                  status={q.order.status}
                  label={orderStatusName[q.order.status]}
                />
              </div>
            </Panel>
          ) : q.status !== "DRAFT" ? (
            <Panel
              id="convert"
              title="Customer's answer"
              icon={ThumbsUp}
              description={
                q.status === "INVOICED"
                  ? "Invoiced. Receive their PO to create the sales order and arrange delivery."
                  : q.status === "ACCEPTED"
                    ? `Accepted${q.acceptedAt ? ` ${formatAgo(q.acceptedAt)}` : ""}. Receive their PO to create the sales order.`
                    : q.status === "DECLINED"
                      ? "The customer said no."
                      : "When their PO arrives, record it here: it creates the sales order."
              }
            >
              <div className="space-y-4">
                {q.acceptNote ? (
                  <p className="rounded-xl border bg-muted/30 px-3 py-2 text-sm whitespace-pre-wrap">
                    <span className="block text-xs text-muted-foreground">
                      Their note
                    </span>
                    {q.acceptNote}
                  </p>
                ) : null}
                {q.status === "SENT" ||
                q.status === "ACCEPTED" ||
                q.status === "INVOICED" ? (
                  <ConvertToOrder
                    id={q.id}
                    total={formatPrice(q.total)}
                    address={q.address ?? ""}
                    district={district}
                    editHref={canEdit ? `/admin/quotations/${q.id}/edit` : null}
                  />
                ) : null}
                {q.status !== "INVOICED" ? (
                  <OutcomeButtons id={q.id} status={q.status} />
                ) : null}
              </div>
            </Panel>
          ) : null}

          {q.status === "SENT" || (q.status === "ACCEPTED" && !q.orderId) ? (
            <Panel title="Reminder" icon={AlarmClock}>
              <ReminderBox
                kind="QUOTATION"
                id={q.id}
                reminder={reminder}
                today={dhakaToday()}
              />
            </Panel>
          ) : null}

          <Panel title="Details" icon={UserRound}>
            <DetailList
              items={[
                {
                  label: "Customer",
                  value: (
                    <Link
                      href={`/admin/customers/${q.customer.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {q.customer.company || q.customer.name}
                    </Link>
                  ),
                },
                {
                  label: "Lead",
                  value: q.quoteRequest ? (
                    <Link
                      href={`/admin/leads/${q.quoteRequest.id}`}
                      className="font-mono text-[13px] hover:text-primary hover:underline"
                    >
                      {q.quoteRequest.reference} (
                      {leadStatusName[q.quoteRequest.status]})
                    </Link>
                  ) : null,
                },
                { label: "Prepared by", value: q.createdBy?.name },
                {
                  label: "Created",
                  value: formatDateTime(q.createdAt),
                },
                {
                  label: "Opened",
                  value: q.viewedAt ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Eye
                        className="size-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      {formatAgo(q.viewedAt)} by the customer
                    </span>
                  ) : q.status === "DRAFT" ? null : (
                    "Not yet"
                  ),
                },
                {
                  label: "Customer link",
                  value: (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex items-center gap-1.5 break-all text-primary hover:underline"
                    >
                      <Link2 className="size-4 shrink-0" aria-hidden="true" />
                      Open as the customer
                    </a>
                  ),
                },
              ]}
            />
          </Panel>

          <Panel title="More">
            <CopyAndDelete
              id={q.id}
              number={q.number}
              canDelete={staff.role === "ADMIN" && !q.order}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Edit works until the quotation is ordered or invoiced. To keep the
              original as it is, make a copy: a new draft with a new number.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
