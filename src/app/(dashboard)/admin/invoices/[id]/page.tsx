// src/app/(dashboard)/admin/invoices/[id]/page.tsx
// One invoice: what's still owed, the document with a status ribbon, payments applied, ways
// to send it, and its history.

import { Banknote, FileMinus2, PencilLine, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VatPanel } from "@/components/admin/accounts/vat-panel";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { CreditList } from "@/components/admin/sales/credit-list";
import { DealFlowPanel } from "@/components/admin/sales/deal-flow";
import {
  InvoiceMore,
  InvoiceShareTools,
} from "@/components/admin/sales/invoice-actions";
import { poDetail } from "@/components/admin/sales/po-panel";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { StatusBadge } from "@/components/admin/shared/page/badges";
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
import { btn, card, successNotice } from "@/components/admin/shared/styles";
import { ReminderBox } from "@/components/admin/todo/todo-forms";
import { DocumentSheet } from "@/components/documents/quotation-sheet";
import { vatFormFor } from "@/lib/admin/accounts/vat";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";
import { invoiceState, invoiceStatusName } from "@/lib/admin/shared/labels";
import { whatsappTo } from "@/lib/admin/shared/messages";
import { reminderFor } from "@/lib/admin/todo/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { dhakaToday, formatDay } from "@/lib/dates";
import { invoicePrintDoc, loadInvoiceDoc } from "@/lib/invoices/document";
import { daysBetween } from "@/lib/invoices/terms";
import { invoiceUrl } from "@/lib/mail/alerts";
import { mailConfigured } from "@/lib/mail/send";
import { prisma } from "@/lib/prisma";
import { UUID } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Invoice" };

export default function InvoicePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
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

  const payable = open && doc.status !== "DRAFT";

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Invoice saved.</p> : null}
      {sp.paid ? <p className={successNotice}>Payment recorded.</p> : null}
      <RecordHero
        back={{ href: "/admin/invoices", label: "Invoices" }}
        title={doc.to.company || doc.to.name}
        badge={
          <StatusBadge
            status={state}
            label={
              state === "OVERDUE"
                ? `Overdue by ${plural(lateBy, "day")}`
                : creditedAll && state === "PAID"
                  ? "Credited"
                  : invoiceStatusName[state]
            }
          />
        }
        description={[
          doc.number,
          doc.to.company && doc.to.name,
          doc.orderNumber && `For ${doc.orderNumber}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={doc.to.phone} />
            <PdfButtons
              href={`/admin/invoices/${doc.id}/pdf`}
              what="Invoice"
              className={heroButton}
            />
            {editable ? (
              <Link
                href={`/admin/invoices/${doc.id}/edit`}
                className={heroButton}
              >
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
            {doc.status === "DRAFT" ? (
              <a href="#send" className={heroPrimary}>
                <Send className="size-4" aria-hidden="true" />
                Send
              </a>
            ) : payable ? (
              <Link href={payHref} className={heroPrimary}>
                <Banknote className="size-4" aria-hidden="true" />
                Record payment
              </Link>
            ) : null}
          </>
        }
        facts={[
          { label: "Balance due", value: formatPrice(doc.balance) },
          { label: "Invoice total", value: formatPrice(doc.total) },
          { label: "Invoice date", value: formatDay(doc.invoiceDate) },
          { label: "Due date", value: formatDay(doc.dueDate) },
        ]}
      />

      <DealFlowPanel
        anchor={{ invoice: doc.id }}
        className="mb-5"
        skip={[`/admin/invoices/${doc.id}`, payHref]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <div className={card}>
            <DocumentSheet
              q={invoicePrintDoc(doc)}
              ribbon={ribbon}
              className="rounded-[inherit] border-0 shadow-none"
            />
          </div>

          <Panel
            title="Payments received"
            bodyClassName={doc.payments.length ? "p-2" : undefined}
            description={
              doc.payments.length
                ? `${formatPrice(doc.amountPaid)} paid, ${formatPrice(doc.balance)} due.`
                : undefined
            }
          >
            {doc.payments.length ? (
              <DocRows>
                {doc.payments.map((p) => (
                  <DocRow
                    key={p.id}
                    href={`/admin/payments/${p.id}`}
                    title={p.number}
                    note={[formatDay(p.date), p.mode, p.reference]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    <span className="font-semibold tabular-nums">
                      {formatPrice(p.amount)}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            ) : (
              <p className="text-sm text-muted-foreground">
                {doc.status === "DRAFT"
                  ? "Send the invoice first, then record payments against it."
                  : "No payments yet."}
              </p>
            )}
          </Panel>

          {doc.creditNotes.length ? (
            <Panel
              title="Credit notes"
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

          <Panel title="Notes and history">
            <NotesAndHistory
              subject="INVOICE"
              id={doc.id}
              entries={activities}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {doc.status !== "VOID" ? (
            <Panel
              id="send"
              title={
                doc.status === "DRAFT" ? "Send to the customer" : "Send again"
              }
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
            <Panel title="Reminder">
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

          <Panel title="Details">
            <Facts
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
                { label: "Phone", value: doc.to.phone },
                { label: "Email", value: doc.to.email },
                {
                  label: "Quotation",
                  value: doc.quotation ? (
                    <Link
                      href={`/admin/quotations/${doc.quotation.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {doc.quotation.number}
                    </Link>
                  ) : null,
                },
                poDetail(doc.po),
                {
                  label: "Sales order",
                  value: doc.order ? (
                    <Link
                      href={`/admin/orders/${doc.order.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {doc.order.number}
                    </Link>
                  ) : null,
                },
                { label: "Terms", value: doc.termName },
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
                        className="text-primary hover:underline"
                      >
                        Open the customer's PDF
                      </a>
                    ),
                },
              ]}
            />
          </Panel>

          {canCredit ? (
            <Panel title="Goods returned or price wrong?">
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
