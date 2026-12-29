// src/app/(dashboard)/admin/vat/new/page.tsx
// Issue a Mushak 6.3 for ?invoice= or a Mushak 6.7 for ?credit=.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VatIssueForm } from "@/components/admin/accounts/vat-form";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EmptyState } from "@/components/admin/shared/lists/list-page";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { btn, card } from "@/components/admin/shared/styles";
import { getVatSettings, vatFormValues } from "@/lib/admin/accounts/vat";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Issue a VAT form" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewVatFormPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewVatFormView {...props} />
    </Suspense>
  );
}

async function NewVatFormView({ searchParams }: Props) {
  const sp = await searchParams;
  const invoice = one(sp.invoice);
  const id = invoice ?? one(sp.credit);
  if (!id) notFound();
  const [settings, initial] = await Promise.all([
    getVatSettings(),
    vatFormValues(invoice ? "INVOICE" : "CREDIT", id),
  ]);
  if (!initial) notFound();
  const number = "error" in initial ? initial.number : initial.sourceNumber;
  const back = {
    href: `/admin/${invoice ? "invoices" : "credit-notes"}/${id}`,
    label: number,
  };
  const problem = !settings.ready
    ? {
        title: "Your BIN details are missing",
        text: "An admin enters the registered name, BIN and address once, on the VAT page.",
      }
    : "error" in initial
      ? { title: "Can't issue this form", text: initial.error }
      : null;
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title={
          invoice ? "Tax invoice (Mushak 6.3)" : "VAT credit note (Mushak 6.7)"
        }
        description={`For ${invoice ? "invoice" : "credit note"} ${number}`}
      />
      {problem || "error" in initial ? (
        <div className={card}>
          <EmptyState
            title={problem?.title ?? ""}
            text={problem?.text}
            action={
              settings.ready ? (
                <Link href={back.href} className={btn}>
                  Back to {number}
                </Link>
              ) : (
                <Link href="/admin/vat#details" className={btn}>
                  Open the VAT page
                </Link>
              )
            }
          />
        </div>
      ) : (
        <VatIssueForm initial={initial} />
      )}
    </div>
  );
}
