// src/app/(dashboard)/admin/quotations/[id]/page.tsx
// One quotation: the document as the customer sees it, ways to send it, the customer's
// answer, turning it into an order, and its history.

import { ClipboardCheck, PencilLine, ReceiptText, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DealFlowPanel } from "@/components/admin/sales/deal-flow";
import { PoPanel } from "@/components/admin/sales/po-panel";
import {
  ConvertToOrder,
  CopyAndDelete,
  OutcomeButtons,
  QuotationShareTools,
} from "@/components/admin/sales/quotation-actions";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { Pill, StatusBadge } from "@/components/admin/shared/page/badges";
import {
  OriginWarning,
  PdfButtons,
} from "@/components/admin/shared/page/document-buttons";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { card, successNotice } from "@/components/admin/shared/styles";
import { ReminderBox } from "@/components/admin/todo/todo-forms";
import { QuotationSheet } from "@/components/documents/quotation-sheet";
import { districts } from "@/config/commerce";
import { getQuotation } from "@/lib/admin/sales/quotations";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";
import {
  invoiceState,
  invoiceStatusName,
  orderStatusName,
  quotationEditable,
  quotationState,
  quotationStatusName,
} from "@/lib/admin/shared/labels";
import { whatsappTo } from "@/lib/admin/shared/messages";
import { reminderFor } from "@/lib/admin/todo/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { dhakaToday, formatDay } from "@/lib/dates";
import { toPo } from "@/lib/documents/customer-po";
import { formatPhone } from "@/lib/forms/phone";
import { quotationUrl } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { loadQuotationDoc } from "@/lib/quotations/document";
import {
  equipmentName,
  repairStage,
  stageName,
  stageTone,
} from "@/lib/repairs/repairs";
import { UUID } from "@/lib/search-params";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Quotation" };

export default function QuotationPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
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
    _count: { invoices: q.invoices.filter((i) => i.status !== "VOID").length },
  });
  /** With the customer: a PO, an order or an invoice can follow. */
  const answerable =
    q.status === "SENT" || q.status === "ACCEPTED" || q.status === "INVOICED";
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
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Quotation saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/quotations", label: "Quotations" }}
        title={q.company || q.name}
        badge={
          <StatusBadge
            status={state}
            label={q.order ? "Ordered" : quotationStatusName[state]}
          />
        }
        description={[q.number, q.company && q.name, doc.subject]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={q.phone} />
            <PdfButtons
              href={`/admin/quotations/${q.id}/pdf`}
              what="Quotation"
              className={heroButton}
            />
            {canEdit ? (
              <Link
                href={`/admin/quotations/${q.id}/edit`}
                className={heroButton}
              >
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
            {answerable ? (
              <Link
                href={`/admin/invoices/new?quotation=${q.id}`}
                className={heroButton}
              >
                <ReceiptText className="size-4" aria-hidden="true" />
                {q.invoices.length ? "Another invoice" : "Convert to invoice"}
              </Link>
            ) : null}
            {q.status === "DRAFT" ? (
              <a href="#send" className={heroPrimary}>
                <Send className="size-4" aria-hidden="true" />
                Send
              </a>
            ) : answerable && !q.order ? (
              <a href="#convert" className={heroPrimary}>
                <ClipboardCheck className="size-4" aria-hidden="true" />
                Receive PO
              </a>
            ) : null}
          </>
        }
        facts={[
          { label: "Total", value: formatPrice(q.total) },
          { label: "Dated", value: formatDay(q.quoteDate) },
          { label: "Valid until", value: formatDay(q.validUntil) },
          {
            label: "Opened by the customer",
            value: q.viewedAt
              ? formatAgo(q.viewedAt)
              : q.status === "DRAFT"
                ? "Not sent yet"
                : "Not yet",
          },
        ]}
      />

      <DealFlowPanel
        anchor={{ quotation: q.id }}
        className="mb-5"
        skip={[`/admin/quotations/${q.id}`]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <div className={card}>
            <QuotationSheet
              q={doc}
              className="rounded-[inherit] border-0 shadow-none"
            />
          </div>

          <Panel title="Notes and history">
            <NotesAndHistory
              subject="QUOTATION"
              id={q.id}
              entries={activities}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {editable ? (
            <Panel
              id="send"
              title={
                q.status === "DRAFT" ? "Send to the customer" : "Send again"
              }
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
              <QuotationShareTools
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

          {q.repairJobs.length ? (
            <Panel title="For repair" bodyClassName="p-2">
              <DocRows>
                {q.repairJobs.map((r) => {
                  const stage = repairStage(r);
                  return (
                    <DocRow
                      key={r.id}
                      href={`/admin/repairs/${r.id}`}
                      title={r.number}
                      note={equipmentName(r)}
                    >
                      <Pill tone={stageTone[stage]}>{stageName[stage]}</Pill>
                    </DocRow>
                  );
                })}
              </DocRows>
            </Panel>
          ) : null}

          {q.invoices.length ? (
            <Panel title="Invoices" bodyClassName="p-2">
              <DocRows>
                {q.invoices.map((inv) => {
                  const st = invoiceState(inv.status, inv.dueDate);
                  return (
                    <DocRow
                      key={inv.id}
                      href={`/admin/invoices/${inv.id}`}
                      title={inv.number}
                      note={formatPrice(inv.total)}
                    >
                      <StatusBadge status={st} label={invoiceStatusName[st]} />
                    </DocRow>
                  );
                })}
              </DocRows>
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
            <Panel title="Sales order" bodyClassName="p-2">
              <DocRows>
                <DocRow
                  href={`/admin/orders/${q.order.id}`}
                  title={q.order.number}
                >
                  <StatusBadge
                    status={q.order.status}
                    label={orderStatusName[q.order.status]}
                  />
                </DocRow>
              </DocRows>
            </Panel>
          ) : q.status !== "DRAFT" ? (
            <Panel
              id="convert"
              title="Customer's answer"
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
                  <p className="rounded-xl bg-[#f7f5f5] px-4 py-3 text-sm whitespace-pre-wrap">
                    <span className="block text-xs text-muted-foreground">
                      Their note
                    </span>
                    {q.acceptNote}
                  </p>
                ) : null}
                {answerable ? (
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
            <Panel title="Reminder">
              <ReminderBox
                kind="QUOTATION"
                id={q.id}
                reminder={reminder}
                today={dhakaToday()}
              />
            </Panel>
          ) : null}

          <Panel title="Details">
            <Facts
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
                { label: "Phone", value: formatPhone(q.phone) },
                { label: "Email", value: q.email },
                {
                  label: "Lead",
                  value: q.quoteRequest ? (
                    <Link
                      href={`/admin/leads/${q.quoteRequest.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {q.quoteRequest.reference}
                    </Link>
                  ) : null,
                },
                { label: "Prepared by", value: q.createdBy?.name },
                { label: "Created", value: formatDateTime(q.createdAt) },
                {
                  label: "Customer link",
                  value: (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener"
                      className="text-primary hover:underline"
                    >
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
