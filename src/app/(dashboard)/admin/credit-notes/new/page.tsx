// src/app/(dashboard)/admin/credit-notes/new/page.tsx
// A new credit note against ?invoice= or ?purchase=; without one, a list to pick from.

import { FileMinus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditNoteForm } from "@/components/admin/credit-note-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  SearchBox,
  TableFrame,
} from "@/components/admin/ui";
import { creditable, creditFormSource } from "@/lib/admin/credit-notes";
import { peekDocumentCounter } from "@/lib/admin/numbering";
import { formatMoney } from "@/lib/purchases/money";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "New credit note" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewCreditNotePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <NewCreditNoteView {...props} />
    </Suspense>
  );
}

async function NewCreditNoteView({ searchParams }: Props) {
  const sp = await searchParams;
  const invoice = one(sp.invoice);
  const purchase = one(sp.purchase);
  if (!invoice && !purchase)
    return <PickView q={one(sp.q)} status={one(sp.status)} />;

  const source = await creditFormSource({ invoice, purchase });
  if (!source) notFound();
  const back = invoice
    ? { href: `/admin/invoices/${invoice}`, label: "Invoice" }
    : { href: `/admin/purchases/${purchase}`, label: "Purchase" };
  const problem =
    "error" in source
      ? source.error
      : source.lines.some((l) => l.unitsLeft || l.amountLeft) ||
          source.extraLeft
        ? null
        : "Everything on it has been credited already.";
  if ("error" in source || problem)
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader back={back} title="New credit note" />
        <EmptyState
          icon={FileMinus2}
          title="This can't be credited"
          text={problem ?? ""}
          action={
            <Link href={back.href} className={btn}>
              Go back
            </Link>
          }
        />
      </div>
    );
  const customer = source.kind === "CUSTOMER";
  const counter = await peekDocumentCounter(
    customer ? "creditNote" : "supplierCredit",
  );
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ ...back, label: source.number }}
        title={customer ? "New credit note" : "Credit from a supplier"}
        description={`${customer ? "To" : "From"} ${source.party.name}, against ${source.number} of ${formatMoney(source.total, source.currency)}.`}
      />
      <CreditNoteForm
        source={source}
        number={counter.preview}
        today={dhakaToday()}
      />
    </div>
  );
}

async function PickView({ q, status }: { q?: string; status?: string }) {
  const kind = status === "SUPPLIER" ? "SUPPLIER" : "CUSTOMER";
  const customer = kind === "CUSTOMER";
  const rows = await creditable(kind, q);
  const tab = (to: string, label: string, on: boolean) => (
    <Link
      href={to}
      aria-current={on ? "page" : undefined}
      className={cn(btn, on && "border-primary text-primary")}
    >
      {label}
    </Link>
  );
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: "/admin/credit-notes", label: "Credit notes" }}
        title="New credit note"
        description={
          customer
            ? "Pick the invoice to credit."
            : "Pick the purchase the supplier is crediting. Its goods must have been received."
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {tab("/admin/credit-notes/new", "To a customer", customer)}
          {tab(
            "/admin/credit-notes/new?status=SUPPLIER",
            "From a supplier",
            !customer,
          )}
        </div>
        <SearchBox
          action="/admin/credit-notes/new"
          q={q}
          status={customer ? undefined : kind}
          placeholder={
            customer ? "Invoice or customer" : "Purchase or supplier"
          }
        />
      </div>
      {rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{customer ? "Invoice" : "Purchase"}</th>
              <th scope="col">{customer ? "Customer" : "Supplier"}</th>
              <th scope="col" className="text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="relative">
                <td className="whitespace-nowrap text-muted-foreground">
                  {formatDay(r.day)}
                </td>
                <td>
                  <Link
                    href={`/admin/credit-notes/new?${customer ? "invoice" : "purchase"}=${r.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {r.number}
                  </Link>
                </td>
                <td className="font-medium">{r.party}</td>
                <td className="text-right whitespace-nowrap tabular-nums">
                  {formatMoney(r.total, r.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={FileMinus2}
          title={q ? "Nothing matches" : "Nothing to credit yet"}
          text={
            q
              ? "Try another search."
              : customer
                ? "Sent invoices show here."
                : "Received purchases show here."
          }
        />
      )}
    </div>
  );
}
