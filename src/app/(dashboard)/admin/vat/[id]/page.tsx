// src/app/(dashboard)/admin/vat/[id]/page.tsx
// One Mushak 6.3 or 6.7, ready to print in two copies.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { money, Notice } from "@/components/admin/accounts/report-parts";
import { CancelVatForm } from "@/components/admin/accounts/vat-form";
import { VatSheet } from "@/components/admin/accounts/vat-sheet";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { Pill } from "@/components/admin/shared/page/badges";
import { PrintButton } from "@/components/admin/shared/page/record-forms";
import {
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { successNotice } from "@/components/admin/shared/styles";
import { getVatForm, issuedDay, issuedTime } from "@/lib/admin/accounts/vat";
import { formatDateTime } from "@/lib/admin/shared/format";
import { requireStaff } from "@/lib/auth/session";
import { vatNumber } from "@/lib/vat/forms";

export const metadata: Metadata = { title: "VAT form" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** "2026-12-23" → "23/12/2026" */
const printed = (d: Date) => issuedDay(d).split("-").reverse().join("/");

export default function VatFormPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <VatFormView {...props} />
    </Suspense>
  );
}

async function VatFormView({ params, searchParams }: Props) {
  const { id } = await params;
  const [f, staff, sp] = await Promise.all([
    getVatForm(id),
    requireStaff(),
    searchParams,
  ]);
  if (!f) notFound();
  const sale = f.kind === "INVOICE";
  const back = f.invoice
    ? { href: `/admin/invoices/${f.invoice.id}`, label: f.invoice.number }
    : f.creditNote
      ? {
          href: `/admin/credit-notes/${f.creditNote.id}`,
          label: f.creditNote.number,
        }
      : { href: "/admin/vat", label: "VAT" };
  return (
    <div className="mx-auto max-w-[88rem]">
      <div className="print:hidden">
        {sp.saved ? <p className={successNotice}>Form issued.</p> : null}
        <RecordHero
          back={back}
          title={`Mushak ${sale ? "6.3" : "6.7"}, ${f.number}`}
          badge={
            f.cancelledAt ? (
              <Pill tone="red">Cancelled</Pill>
            ) : (
              <Pill tone="green">Issued</Pill>
            )
          }
          description={[
            f.buyerName,
            f.buyerBin ? `BIN ${f.buyerBin}` : "No BIN",
            f.createdBy && `issued by ${f.createdBy.name}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          actions={
            <>
              {staff.role === "ADMIN" && !f.cancelledAt ? (
                <CancelVatForm
                  id={f.id}
                  number={f.number}
                  className={heroButton}
                />
              ) : null}
              <PrintButton className={heroPrimary} />
            </>
          }
          facts={[
            { label: "Issued", value: formatDateTime(f.issuedAt) },
            {
              label: sale ? "Value without VAT" : "Value taken off",
              value: money(f.value),
            },
            { label: "VAT", value: money(f.vatAmount) },
            { label: "With VAT", value: money(f.value + f.vatAmount) },
          ]}
        />
        <div className="mb-4 space-y-3 px-1 text-sm text-muted-foreground">
          {f.cancelReason ? (
            <Notice>Cancelled: {f.cancelReason}</Notice>
          ) : (
            <p>
              Prints two copies on A4, sideways: the original for the buyer and
              one to keep for five years. Sign and seal both.
            </p>
          )}
          {f.corrections.map((c) => (
            <p key={c.id}>
              Corrected by{" "}
              <Link
                href={`/admin/vat/${c.id}`}
                className="font-medium text-primary hover:underline"
              >
                Mushak 6.7 number {vatNumber(c)}
              </Link>
            </p>
          ))}
        </div>
      </div>
      <VatSheet
        f={{
          ...f,
          date: printed(f.issuedAt),
          time: issuedTime(f.issuedAt),
          cancelled: f.cancelledAt !== null,
          against: f.against && {
            number: vatNumber(f.against),
            date: printed(f.against.issuedAt),
          },
        }}
      />
    </div>
  );
}
