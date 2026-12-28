// src/app/(dashboard)/admin/supplier-payments/[id]/page.tsx
// One payment to a supplier: what it paid, from which account, and its history.

import {
  Mail,
  MessageCircle,
  PencilLine,
  Phone,
  ShoppingCart,
  Undo2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DocRow, DocRows } from "@/components/admin/doc-rows";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/record-hero";
import { successNotice } from "@/components/admin/styles";
import { DeleteSupplierPayment } from "@/components/admin/supplier-payment-form";
import { Timeline } from "@/components/admin/timeline";
import { Panel, Pill } from "@/components/admin/ui";
import {
  formatDateTime,
  supplierPaymentMessage,
  whatsappTo,
} from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { getSupplierPayment } from "@/lib/admin/supplier-payments";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { supplierPaymentState } from "@/lib/purchases/state";
import { formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Payment made" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SupplierPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <SupplierPaymentView {...props} />
    </Suspense>
  );
}

async function SupplierPaymentView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [p, activities, staff, sp] = await Promise.all([
    getSupplierPayment(id),
    getActivities("SUPPLIER_PAYMENT", id),
    requireStaff(),
    searchParams,
  ]);
  if (!p) notFound();
  const money = (n: number) => formatMoney(n, p.currency);
  const { supplier } = p;
  const state = supplierPaymentState(p);
  // The rest of it can go on a purchase as soon as they have one to pay
  const payable = p.unused > 0 && p.payable;
  const used = round2(p.allocations.reduce((n, a) => n + a.amount, 0));

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Payment saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/supplier-payments", label: "Payments made" }}
        title={supplier.name}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[p.number, supplier.person, supplier.country, p.reference]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {supplier.phone ? (
              <>
                <a href={`tel:${supplier.phone}`} className={heroButton}>
                  <Phone className="size-4" aria-hidden="true" />
                  Call
                </a>
                <a
                  href={whatsappTo(
                    supplier.phone,
                    supplierPaymentMessage(
                      {
                        ...p,
                        name: supplier.person || supplier.name,
                        amount: money(p.amount),
                        paid: p.allocations.map((a) => a.purchase.number),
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
              </>
            ) : null}
            {supplier.email ? (
              <a href={`mailto:${supplier.email}`} className={heroButton}>
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            {p.unused > 0 ? (
              <Link
                href={`/admin/refunds/new?supplier=${supplier.id}`}
                className={heroButton}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                They paid it back
              </Link>
            ) : null}
            <Link
              href={`/admin/supplier-payments/${p.id}/edit`}
              className={payable ? heroPrimary : heroButton}
            >
              {payable ? (
                <ShoppingCart className="size-4" aria-hidden="true" />
              ) : (
                <PencilLine className="size-4" aria-hidden="true" />
              )}
              {payable ? "Put on a purchase" : "Edit"}
            </Link>
          </>
        }
        facts={[
          { label: "Paid", value: money(p.amount) },
          { label: "Date", value: formatDay(p.date) },
          { label: "Paid from", value: p.account?.name ?? p.mode },
          p.unused > 0
            ? { label: "Advance left", value: money(p.unused) }
            : { label: "On purchases", value: money(used) },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel title="Purchases it paid" bodyClassName="p-2">
            {p.allocations.length ? (
              <DocRows>
                {p.allocations.map((a) => (
                  <DocRow
                    key={a.purchase.id}
                    href={`/admin/purchases/${a.purchase.id}`}
                    title={a.purchase.number}
                    note={[
                      a.purchase.billNumber && `bill ${a.purchase.billNumber}`,
                      a.amount < a.purchase.total
                        ? `part of ${money(a.purchase.total)}`
                        : "the whole purchase",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    <span className="text-right tabular-nums">
                      <span className="block font-semibold">
                        {money(a.amount)}
                      </span>
                      {p.currency === TAKA ? null : (
                        <span className="block text-[13px] text-muted-foreground">
                          {formatPrice(a.amountTaka)}
                        </span>
                      )}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            ) : (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                None yet: the whole amount is an advance with them.
              </p>
            )}
          </Panel>

          <Panel title="Notes and history">
            {p.notes ? (
              <p className="mb-5 border-l-2 border-amber-400 pl-3 text-sm whitespace-pre-line">
                {p.notes}
              </p>
            ) : null}
            <NoteForm subject="SUPPLIER_PAYMENT" id={p.id} />
            <div className="mt-6 border-t border-border/60 pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {p.refunds.length ? (
            <Panel title="Paid back" bodyClassName="p-2">
              <DocRows>
                {p.refunds.map((f) => (
                  <DocRow
                    key={f.id}
                    href={`/admin/refunds/${f.id}`}
                    title={f.number}
                    note={formatDay(f.date)}
                  >
                    <span className="font-semibold tabular-nums">
                      {money(f.amount)}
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
                  label: "Supplier",
                  value: (
                    <Link
                      href={`/admin/suppliers/${supplier.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {supplier.name}
                    </Link>
                  ),
                },
                ...(p.currency === TAKA
                  ? []
                  : [
                      { label: "In taka", value: formatPrice(p.amountTaka) },
                      {
                        label: `Taka for 1 ${p.currency}`,
                        value: round2(p.amountTaka / p.amount),
                      },
                    ]),
                { label: "Payment mode", value: p.mode },
                { label: "Reference", value: p.reference },
                { label: "Recorded by", value: p.recordedBy?.name },
                { label: "Recorded", value: formatDateTime(p.createdAt) },
              ]}
            />
          </Panel>

          {staff.role === "ADMIN" ? (
            <Panel title="Delete">
              <DeleteSupplierPayment
                id={p.id}
                number={p.number}
                purchases={p.allocations.map((a) => a.purchase.number)}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins; the purchases it paid become unpaid again.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
