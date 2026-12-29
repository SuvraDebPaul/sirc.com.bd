// src/app/(dashboard)/admin/warranties/[id]/page.tsx
// One warranty certificate: how long it runs, the certificate itself and its history.

import { PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  DeleteWarranty,
  VoidWarranty,
} from "@/components/admin/after-sales/warranty-tools";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { Pill } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  HeroWhatsApp,
  heroButton,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { card, successNotice } from "@/components/admin/shared/styles";
import { WarrantySheet } from "@/components/documents/warranty-sheet";
import { getWarranty } from "@/lib/admin/after-sales/warranties";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatDateTime } from "@/lib/admin/shared/format";
import { warrantyMessage, whatsappTo } from "@/lib/admin/shared/messages";
import { requireStaff } from "@/lib/auth/session";
import { dhakaToday, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { loadWarrantyDocs } from "@/lib/warranty/document";
import { periodText, warrantyState } from "@/lib/warranty/warranty";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Warranty certificate" };

export default function WarrantyPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <WarrantyView {...props} />
    </Suspense>
  );
}

const link = "tabular-nums hover:text-primary hover:underline";

async function WarrantyView({ params, searchParams }: Props) {
  const { id } = await params;
  const w = await getWarranty(id);
  if (!w) notFound();
  const [[doc], activities, staff, sp] = await Promise.all([
    loadWarrantyDocs({ id }),
    getActivities("WARRANTY", id),
    requireStaff(),
    searchParams,
  ]);
  if (!doc) notFound();
  const state = warrantyState(doc, dhakaToday());
  const customer = doc.to.company || doc.to.name;
  const repair = doc.kind === "REPAIR";
  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Certificate saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/warranties", label: "Warranties" }}
        title={customer}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[
          doc.number,
          doc.to.company && doc.to.name,
          repair ? "Repair warranty" : "Product warranty",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={w.phone} />
            {doc.voided ? null : (
              <HeroWhatsApp
                href={whatsappTo(
                  w.phone,
                  warrantyMessage(
                    { ...doc, name: w.name, productName: doc.product.name },
                    staff.name,
                  ),
                )}
              />
            )}
            <PdfButtons
              href={`/admin/warranties/${id}/pdf`}
              what="Certificate"
              className={heroButton}
            />
            {doc.voided ? null : (
              <Link
                href={`/admin/warranties/${id}/edit`}
                className={heroButton}
              >
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            )}
          </>
        }
        facts={[
          { label: repair ? "Equipment" : "Product", value: doc.product.name },
          {
            label: doc.serials.length > 1 ? "Serial numbers" : "Serial number",
            value: doc.serials.join(", "),
          },
          { label: "Period", value: periodText(doc.months) },
          { label: "Valid until", value: formatDay(doc.endDate) },
        ]}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <div className={card}>
            <WarrantySheet
              w={doc}
              className="rounded-[inherit] border-0 shadow-none"
            />
          </div>
          <Panel title="Notes and history">
            <NotesAndHistory subject="WARRANTY" id={id} entries={activities} />
          </Panel>
        </div>
        <div className="min-w-0 space-y-5">
          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Customer",
                  value: w.customerId ? (
                    <Link
                      href={`/admin/customers/${w.customerId}`}
                      className={link}
                    >
                      {customer}
                    </Link>
                  ) : (
                    customer
                  ),
                },
                { label: "Phone", value: formatPhone(w.phone) },
                {
                  label: "Delivery challan",
                  value: w.delivery ? (
                    <Link
                      href={`/admin/deliveries/${w.delivery.id}`}
                      className={link}
                    >
                      {w.delivery.number}
                    </Link>
                  ) : null,
                },
                {
                  label: "Repair job",
                  value: w.repairJob ? (
                    <Link
                      href={`/admin/repairs/${w.repairJob.id}`}
                      className={link}
                    >
                      {w.repairJob.number}
                    </Link>
                  ) : null,
                },
                {
                  label: "In the catalogue",
                  value: w.productId ? (
                    <Link
                      href={`/admin/products/${w.productId}`}
                      className={link}
                    >
                      Open product
                    </Link>
                  ) : null,
                },
                { label: "Made by", value: w.createdBy?.name },
                { label: "Made", value: formatDateTime(w.createdAt) },
                {
                  label: "Void since",
                  value: w.voidedAt ? formatDateTime(w.voidedAt) : null,
                },
              ]}
            />
          </Panel>
          {doc.voided && staff.role !== "ADMIN" ? null : (
            <Panel title="More">
              <div className="flex flex-wrap items-start gap-2">
                {doc.voided ? null : (
                  <VoidWarranty id={id} number={doc.number} />
                )}
                {staff.role === "ADMIN" ? (
                  <DeleteWarranty id={id} number={doc.number} />
                ) : null}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Voiding keeps the certificate and its number on record. Only
                admins can delete.
              </p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
