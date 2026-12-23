// src/app/(dashboard)/admin/invoices/[id]/page.tsx
// One invoice, Zoho style: what to do next, the document with a status ribbon, payments
// applied, ways to send it, and its history.

import {
  AlarmClock,
  ArrowRight,
  Banknote,
  FileMinus2,
  History,
  Link2,
  PencilLine,
  Send,
  UserRound,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditList } from "@/components/admin/credit-list";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import {
  InvoiceMore,
  InvoiceShareTools,
} from "@/components/admin/invoice-actions";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { poDetail } from "@/components/admin/po-panel";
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
import { VatPanel } from "@/components/admin/vat-panel";
import { DocumentSheet } from "@/components/quotations/quotation-sheet";
import { formatAgo, formatDateTime, whatsappTo } from "@/lib/admin/format";
import {
  invoiceState,
  invoiceStatusName,
  paymentTermName,
} from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { reminderFor } from "@/lib/admin/todo";
import { vatFormFor } from "@/lib/admin/vat";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { invoicePrintDoc, loadInvoiceDoc } from "@/lib/invoices/document";
import { daysBetween } from "@/lib/invoices/terms";
import { invoiceUrl } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Invoice" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function InvoicePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <InvoiceView {...props} />
    </Suspense>
  );
}

async function InvoiceView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [doc, activities, staff, reminder, sp, meta, vatForm] =
    await Promise.all([
      loadInvoiceDoc({ id }),
      getActivities("INVOICE", id),
      requireStaff(),
      reminderFor("INVOICE", id),
      searchParams,
      prisma.invoice.findUnique({
        where: { id },
        select: {
          createdAt: true,
          createdBy: { select: { name: true } },
          customer: { select: { id: true, name: true, company: true } },
        },
      }),
      vatFormFor({ invoiceId: id }),
    ]);
  if (!doc || !meta) notFound();

  const state = invoiceState(doc.status, doc.dueDate);
  const open = doc.status !== "VOID" && doc.status !== "PAID";
  const editable = open && !doc.credited && !vatForm;
  const canCredit =
    doc.status !== "DRAFT" && doc.status !== "VOID" && doc.credited < doc.total;
  const creditedAll = doc.credited > 0 && doc.credited >= doc.total;
  const creditHref = `/admin/credit-notes/new?invoice=${doc.id}`;
  const link = invoiceUrl(doc.publicToken);
  const lateBy = daysBetween(doc.dueDate, dhakaToday());
  const whatsapp = whatsappTo(
    doc.to.phone,
    `Dear ${doc.to.name}, please find our invoice ${doc.number} for ${formatPrice(doc.total)}${doc.amountPaid || doc.credited ? ` (balance due ${formatPrice(doc.balance)})` : ""}, due ${formatDay(doc.dueDate)}. Download it here: ${link}\n\n${doc.seller.name}`,
  );
  const payHref = `/admin/payments/new?invoice=${doc.id}`;

  const ribbon =
    state === "OVERDUE"
      ? { label: "Overdue", tone: "red" as const }
      : state === "PAID"
        ? creditedAll
          ? { label: "Credited", tone: "gray" as const }
          : { label: "Paid", tone: "green" as const }
        : state === "PARTIALLY_PAID"
          ? { label: "Partly paid", tone: "amber" as const }
          : state === "VOID"
            ? { label: "Void", tone: "gray" as const }
            : state === "DRAFT"
              ? { label: "Draft", tone: "gray" as const }
              : { label: "Sent", tone: "blue" as const };

  const next =
    state === "DRAFT"
      ? {
          title: "Send this invoice",
          text: "It's a draft: send it by email or WhatsApp, or mark it as sent once you've handed it over.",
          action: null,
        }
      : state === "OVERDUE"
        ? {
            title: `Payment is overdue by ${lateBy} ${lateBy === 1 ? "day" : "days"}`,
            text: `${formatPrice(doc.balance)} was due on ${formatDay(doc.dueDate)}. Record the payment when it comes in, or send a reminder.`,
            action: "pay",
          }
        : state === "SENT" || state === "PARTIALLY_PAID"
          ? {
              title: "Record the payment when it's received",
              text: `${formatPrice(doc.balance)} due ${formatDay(doc.dueDate)}.`,
              action: "pay",
            }
          : null;

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Invoice saved.</p> : null}
      {sp.paid ? <p className={successNotice}>Payment recorded.</p> : null}
      <PageHeader
        back={{ href: "/admin/invoices", label: "Invoices" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{doc.number}</span>
            <StatusBadge
              status={state}
              label={
                state === "OVERDUE"
                  ? `Overdue by ${lateBy} ${lateBy === 1 ? "day" : "days"}`
                  : creditedAll && state === "PAID"
                    ? "Credited"
                    : invoiceStatusName[state]
              }
            />
          </span>
        }
        description={`${doc.to.company || doc.to.name} · ${formatPrice(doc.total)} · due ${formatDay(doc.dueDate)}`}
        actions={
          <>
            {open && doc.status !== "DRAFT" ? (
              <Link href={payHref} className={primary}>
                <Banknote className="size-4" aria-hidden="true" />
                Record payment
              </Link>
            ) : null}
            {editable ? (
              <Link href={`/admin/invoices/${doc.id}/edit`} className={btn}>
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
            <PdfButtons href={`/admin/invoices/${doc.id}/pdf`} />
          </>
        }
      />

      <DealFlowPanel anchor={{ invoice: doc.id }} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {next ? (
            <div
              className={cn(
                "flex flex-wrap items-center gap-4 rounded-2xl border px-5 py-4",
                state === "OVERDUE"
                  ? "border-red-600/20 bg-red-50/70"
                  : "border-primary/15 bg-primary/5",
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  What&apos;s next?
                </p>
                <p className="mt-0.5 font-semibold">{next.title}</p>
                <p className="text-sm text-muted-foreground">{next.text}</p>
              </div>
              {next.action === "pay" ? (
                <Link href={payHref} className={primary}>
                  Record payment
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          ) : null}

          <DocumentSheet q={invoicePrintDoc(doc)} ribbon={ribbon} />

          <Panel
            title="Payments received"
            icon={Wallet}
            description={
              doc.payments.length
                ? `${formatPrice(doc.amountPaid)} paid, ${formatPrice(doc.balance)} due.`
                : "No payments yet."
            }
            actions={
              open && doc.status !== "DRAFT" ? (
                <Link href={payHref} className={btn}>
                  <Banknote className="size-4" aria-hidden="true" />
                  Record payment
                </Link>
              ) : undefined
            }
          >
            {doc.payments.length ? (
              <ul className="divide-y">
                {doc.payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div>
                      <Link
                        href={`/admin/payments/${p.id}`}
                        className="font-mono text-[13px] font-semibold text-primary hover:underline"
                      >
                        {p.number}
                      </Link>
                      <span className="ml-2 text-muted-foreground">
                        {formatDay(p.date)} · {p.mode}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </span>
                    </div>
                    <span className="font-medium tabular-nums">
                      {formatPrice(p.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {doc.status === "DRAFT"
                  ? "Send the invoice first; then record payments against it."
                  : "Payments recorded against this invoice show here."}
              </p>
            )}
          </Panel>

          {doc.creditNotes.length ? (
            <Panel
              title="Credit notes"
              icon={FileMinus2}
              description={`${formatPrice(doc.credited)} taken off this invoice.`}
            >
              <CreditList
                rows={doc.creditNotes.map((c) => ({
                  ...c,
                  href: `/admin/credit-notes/${c.id}`,
                  note: c.reason,
                  amount: `−${formatPrice(c.total)}`,
                }))}
              />
            </Panel>
          ) : null}

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="INVOICE" id={doc.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          {doc.status !== "VOID" ? (
            <Panel
              title={
                doc.status === "DRAFT" ? "Send to the customer" : "Send again"
              }
              icon={Send}
              description={
                doc.status === "DRAFT"
                  ? "It's a draft: the customer hasn't seen it yet."
                  : doc.sentAt
                    ? `Sent ${formatAgo(doc.sentAt)}.`
                    : undefined
              }
            >
              <OriginWarning
                items={doc.items}
                editHref={
                  editable ? `/admin/invoices/${doc.id}/edit` : undefined
                }
              />
              <InvoiceShareTools
                id={doc.id}
                draft={doc.status === "DRAFT"}
                email={doc.to.email}
                mailReady={mailConfigured()}
                link={link}
                pdfHref={`/admin/invoices/${doc.id}/pdf?download=1`}
                whatsappHref={whatsapp}
              />
            </Panel>
          ) : null}

          {doc.status === "SENT" || doc.status === "PARTIALLY_PAID" ? (
            <Panel title="Reminder" icon={AlarmClock}>
              <ReminderBox
                kind="INVOICE"
                id={doc.id}
                reminder={reminder}
                today={dhakaToday()}
              />
            </Panel>
          ) : null}

          {doc.status !== "DRAFT" && doc.status !== "VOID" ? (
            <VatPanel form={vatForm} kind="INVOICE" id={doc.id} />
          ) : null}

          <Panel title="Details" icon={UserRound}>
            <DetailList
              items={[
                {
                  label: "Customer",
                  value: (
                    <Link
                      href={`/admin/customers/${meta.customer.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {meta.customer.company || meta.customer.name}
                    </Link>
                  ),
                },
                {
                  label: "Quotation",
                  value: doc.quotation ? (
                    <Link
                      href={`/admin/quotations/${doc.quotation.id}`}
                      className="font-mono text-[13px] hover:text-primary hover:underline"
                    >
                      {doc.quotation.number}
                    </Link>
                  ) : null,
                },
                poDetail(doc.po),
                {
                  label: "Order",
                  value: doc.order ? (
                    <Link
                      href={`/admin/orders/${doc.order.id}`}
                      className="font-mono text-[13px] hover:text-primary hover:underline"
                    >
                      {doc.order.number}
                    </Link>
                  ) : null,
                },
                { label: "Terms", value: paymentTermName(doc.termDays) },
                { label: "Salesperson", value: doc.signer?.name },
                { label: "Prepared by", value: meta.createdBy?.name },
                { label: "Created", value: formatDateTime(meta.createdAt) },
                {
                  label: "Customer link",
                  value:
                    doc.status === "DRAFT" || doc.status === "VOID" ? null : (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-1.5 break-all text-primary hover:underline"
                      >
                        <Link2 className="size-4 shrink-0" aria-hidden="true" />
                        Open the customer's PDF
                      </a>
                    ),
                },
              ]}
            />
          </Panel>

          {canCredit ? (
            <Panel title="Goods returned or price wrong?" icon={FileMinus2}>
              <Link href={creditHref} className={btn}>
                <FileMinus2 className="size-4" aria-hidden="true" />
                Make a credit note
              </Link>
              <p className="mt-3 text-xs text-muted-foreground">
                Takes an amount off this invoice and puts returned goods back
                into stock.
              </p>
            </Panel>
          ) : null}

          <Panel title="More">
            <InvoiceMore
              id={doc.id}
              number={doc.number}
              canVoid={
                doc.status !== "VOID" &&
                doc.amountPaid === 0 &&
                !doc.credited &&
                !vatForm
              }
              canDelete={
                staff.role === "ADMIN" &&
                doc.payments.length === 0 &&
                doc.creditNotes.length === 0 &&
                !vatForm
              }
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Void keeps the invoice and its number on record but stops it
              counting as owed. Only admins can delete.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
