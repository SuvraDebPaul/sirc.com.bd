// src/app/(dashboard)/admin/credit-notes/[id]/page.tsx
// One credit note: the printed document (ours) or our record of it (a supplier's).
import { Landmark, MessageCircle, Phone, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteCreditNote } from "@/components/admin/credit-note-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/record-hero";
import { card, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { Panel, PdfButtons, Pill } from "@/components/admin/ui";
import { VatPanel } from "@/components/admin/vat-panel";
import { DocumentSheet } from "@/components/quotations/quotation-sheet";
import { getCreditNote } from "@/lib/admin/credit-notes";
import { advancesOf } from "@/lib/admin/credit-source";
import {
  creditMessage,
  formatDateTime,
  formatPhone,
  whatsappTo,
} from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { vatFormFor } from "@/lib/admin/vat";
import { requireStaff } from "@/lib/auth/session";
import { formatMoney } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { creditNotePrintDoc } from "@/lib/returns/document";
import { plural } from "@/lib/todo/todo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Credit note" };

const goodsText = {
  CUSTOMER: {
    BACK: "Back in our stock",
    UNBILLED: "Not delivered, or to be invoiced again",
    NONE: null,
  },
  SUPPLIER: { BACK: "Sent back", UNBILLED: null, NONE: null },
} as const;

export default function CreditNotePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <CreditNoteView {...props} />
    </Suspense>
  );
}

async function CreditNoteView({ params, searchParams }: Props) {
  const { id } = await params;
  const [n, staff, sp] = await Promise.all([
    getCreditNote(id),
    requireStaff(),
    searchParams,
  ]);
  if (!n) notFound();
  const customer = n.kind === "CUSTOMER";
  const [doc, activities, advances, vatForm, invoiceForm] = await Promise.all([
    customer ? creditNotePrintDoc(id) : null,
    getActivities("CREDIT_NOTE", id),
    advancesOf(n.kind, n.party.id),
    customer ? vatFormFor({ creditNoteId: id }) : null,
    customer ? vatFormFor({ invoiceId: n.source.id }) : null,
  ]);
  const money = (v: number) => formatMoney(v, n.currency);
  const line = (label: string, value: number, strong?: boolean) => (
    <div
      className={
        strong
          ? "flex justify-between gap-4 border-t pt-1.5 font-semibold"
          : "flex justify-between gap-4"
      }
    >
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular-nums">{money(value)}</dd>
    </div>
  );
  const goods = n.items.flatMap((i) => {
    const text = i.quantity ? goodsText[n.kind][i.goods] : null;
    return text ? [{ ...i, text }] : [];
  });

  const issueVat = Boolean(invoiceForm && !vatForm);

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Credit note saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/credit-notes", label: "Credit notes" }}
        title={n.party.name}
        badge={
          <Pill tone={customer ? "blue" : "gray"}>
            {customer ? "To a customer" : "From a supplier"}
          </Pill>
        }
        description={[n.number, n.party.contact, n.reason]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {n.party.phone ? (
              <a href={`tel:${n.party.phone}`} className={heroButton}>
                <Phone className="size-4" aria-hidden="true" />
                Call
              </a>
            ) : null}
            {customer && n.party.phone ? (
              <a
                href={whatsappTo(
                  n.party.phone,
                  creditMessage(
                    {
                      ...n,
                      name: n.party.contact ?? n.party.name,
                      against: n.source.number,
                    },
                    staff.name,
                  ),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={heroButton}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp
              </a>
            ) : null}
            {customer ? (
              <PdfButtons
                href={`/admin/credit-notes/${n.id}/pdf`}
                what="Credit Note"
                className={heroButton}
              />
            ) : null}
            {advances.length ? (
              <Link
                href={`/admin/refunds/new?${customer ? "customer" : "supplier"}=${n.party.id}`}
                className={issueVat ? heroButton : heroPrimary}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                {customer ? "Refund them" : "Record their refund"}
              </Link>
            ) : null}
            {issueVat ? (
              <Link
                href={`/admin/vat/new?credit=${n.id}`}
                className={heroPrimary}
              >
                <Landmark className="size-4" aria-hidden="true" />
                Issue Mushak 6.7
              </Link>
            ) : null}
          </>
        }
        facts={[
          { label: "Credit", value: money(n.total) },
          { label: "Date", value: formatDay(n.date) },
          {
            label: customer ? "Off invoice" : "Off purchase",
            value: n.source.number,
          },
          {
            label: "Goods",
            value: n.moved
              ? `${plural(n.moved, "unit")} ${customer ? "back in stock" : "sent back"}`
              : "Stock not changed",
          },
        ]}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          {doc ? (
            <div className={card}>
              <DocumentSheet
                q={doc}
                className="rounded-[inherit] border-0 shadow-none"
              />
            </div>
          ) : (
            <Panel title="Credited">
              <ul className="-mt-2 divide-y divide-border/60">
                {n.items.map((i) => (
                  <li
                    key={i.id}
                    className="flex items-start justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{i.name}</p>
                      <p className="text-[13px] text-muted-foreground">
                        {i.quantity
                          ? `${i.quantity} ${i.unit ?? (i.quantity === 1 ? "unit" : "units")}`
                          : "Amount only"}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">
                      {money(i.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              <dl className="mt-2 ml-auto max-w-xs space-y-1.5 border-t pt-4 text-sm">
                {line("Before VAT", n.net)}
                {n.vat ? line("VAT", n.vat) : null}
                {line("Total credit", n.total, true)}
              </dl>
            </Panel>
          )}
          <Panel title="Notes and history">
            <NoteForm subject="CREDIT_NOTE" id={n.id} />
            <div className="mt-6 border-t border-border/60 pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>
        <div className="min-w-0 space-y-5">
          <Panel title="Details">
            <Facts
              items={[
                {
                  label: customer ? "Customer" : "Supplier",
                  value: (
                    <Link
                      href={`/admin/${customer ? "customers" : "suppliers"}/${n.party.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {n.party.name}
                    </Link>
                  ),
                },
                {
                  label: "Phone",
                  value: n.party.phone ? formatPhone(n.party.phone) : null,
                },
                {
                  label: customer ? "Invoice" : "Purchase",
                  value: (
                    <Link
                      href={`/admin/${customer ? "invoices" : "purchases"}/${n.source.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {n.source.number}
                    </Link>
                  ),
                },
                { label: "Reason", value: n.reason },
                { label: "Their number", value: n.reference },
                {
                  label: "Notes",
                  value: n.notes ? (
                    <span className="whitespace-pre-line">{n.notes}</span>
                  ) : null,
                },
                { label: "Made by", value: n.createdBy },
                { label: "Made", value: formatDateTime(n.createdAt) },
              ]}
            />
          </Panel>
          {vatForm || invoiceForm ? (
            <VatPanel form={vatForm} kind="CREDIT" id={n.id} />
          ) : null}
          {goods.length ? (
            <Panel title="Goods">
              <ul className="-my-2.5 divide-y divide-border/60 text-sm">
                {goods.map((i) => (
                  <li key={i.id} className="py-2.5">
                    <p className="font-medium">
                      {i.quantity} × {i.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {i.text}
                      {i.productId && i.goods === "BACK" ? (
                        <>
                          {" · "}
                          <Link
                            href={`/admin/stock/${i.productId}`}
                            className="hover:text-primary hover:underline"
                          >
                            See stock
                          </Link>
                        </>
                      ) : null}
                    </p>
                    {i.serials ? (
                      <p className="mt-1 text-xs tabular-nums whitespace-pre-line text-muted-foreground">
                        {i.serials}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          {staff.role === "ADMIN" ? (
            <Panel title="More">
              <DeleteCreditNote
                id={n.id}
                number={n.number}
                against={n.source.number}
                moved={n.moved}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins. A credit note can&apos;t be edited: delete a wrong
                one and make it again.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
