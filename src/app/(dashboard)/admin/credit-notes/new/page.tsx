// src/app/(dashboard)/admin/credit-notes/new/page.tsx
// A new credit note against ?invoice= or ?purchase=; without one, a list to pick from.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { CreditNoteForm } from "@/components/admin/sales/credit-note-form";
import { PickRow } from "@/components/admin/shared/lists/doc-rows";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  SearchBox,
} from "@/components/admin/shared/lists/list-page";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { btn } from "@/components/admin/shared/styles";
import { creditable, creditFormSource } from "@/lib/admin/sales/credit-notes";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { dhakaToday, formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/purchases/money";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "New credit note" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewCreditNotePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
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
      <div className="mx-auto max-w-[88rem]">
        <PageHeader back={back} title="New credit note" />
        <EmptyState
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
    <div className="mx-auto max-w-[88rem]">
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
    <li>
      <Link
        href={to}
        aria-current={on ? "page" : undefined}
        className={cn(
          "flex h-9 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
          on &&
            "bg-primary/[0.09] text-primary hover:bg-primary/[0.09] hover:text-primary",
        )}
      >
        {label}
      </Link>
    </li>
  );
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/credit-notes", label: "Credit notes" }}
        title="New credit note"
        description={
          customer
            ? "Pick the invoice to credit."
            : "Pick the purchase the supplier is crediting. Its goods must have been received."
        }
      />
      <ListCard>
        <ListToolbar>
          <nav aria-label="Who the credit is for">
            <ul className="flex gap-1">
              {tab("/admin/credit-notes/new", "To a customer", customer)}
              {tab(
                "/admin/credit-notes/new?status=SUPPLIER",
                "From a supplier",
                !customer,
              )}
            </ul>
          </nav>
          <SearchBox
            action="/admin/credit-notes/new"
            q={q}
            status={customer ? undefined : kind}
            placeholder={
              customer ? "Invoice or customer" : "Purchase or supplier"
            }
          />
        </ListToolbar>
        {rows.length ? (
          <>
            <ul className="border-t border-border/60 p-2">
              {rows.map((r) => (
                <PickRow
                  key={r.id}
                  href={`/admin/credit-notes/new?${customer ? "invoice" : "purchase"}=${r.id}`}
                  name={r.party}
                  note={`${r.number} · ${formatDay(r.day)}`}
                  amount={formatMoney(r.total, r.currency)}
                  step="Credit this"
                />
              ))}
            </ul>
            {rows.length === 20 ? (
              <p className="border-t border-border/60 px-5 py-3 text-[13px] text-muted-foreground">
                The latest 20. Search for an older one.
              </p>
            ) : null}
          </>
        ) : (
          <EmptyState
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
      </ListCard>
    </div>
  );
}
