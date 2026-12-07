// src/app/(dashboard)/admin/leads/[id]/page.tsx

import { Check, Mail, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm, StatusButtons } from "@/components/admin/record-forms";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
} from "@/components/admin/ui";
import { formatDateTime, formatPhone, whatsappTo } from "@/lib/admin/format";
import {
  contactPreferenceName,
  leadKindName,
  leadStatuses,
  leadStatusName,
} from "@/lib/admin/labels";
import { getActivities, getLead, otherLeadsFor } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Quote request" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A core service or solution area (drafts included), else the raw value. */
async function serviceName(slug: string) {
  const service = await prisma.service.findUnique({
    where: { slug },
    select: { title: true },
  });
  if (service) return service.title;
  const solution = await prisma.solution.findUnique({
    where: { slug },
    select: { name: true },
  });
  return solution?.name ?? slug;
}

const btn =
  "inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted";

export default function LeadPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <LeadView {...props} />
    </Suspense>
  );
}

async function LeadView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const lead = await getLead(id);
  if (!lead) notFound();

  const [activities, others, service] = await Promise.all([
    getActivities("LEAD", lead.id),
    otherLeadsFor(lead.phone, lead.id),
    lead.service ? serviceName(lead.service) : null,
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        back={{ href: "/admin/leads", label: "Quote requests" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{lead.reference}</span>
            <StatusBadge
              status={lead.status}
              label={leadStatusName[lead.status]}
            />
          </span>
        }
        description={`${leadKindName[lead.kind]} request · received ${formatDateTime(lead.createdAt)}`}
        actions={
          <>
            <a href={`tel:${lead.phone}`} className={btn}>
              <Phone className="size-4" aria-hidden="true" />
              Call
            </a>
            <a
              href={whatsappTo(
                lead.phone,
                `Hello ${lead.name}, this is SIRC Engineering about your quotation request ${lead.reference}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
            {lead.email ? (
              <a
                href={`mailto:${lead.email}?subject=${encodeURIComponent(`Your quotation request ${lead.reference}`)}`}
                className={btn}
              >
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Status">
            <StatusButtons
              kind="lead"
              id={lead.id}
              current={lead.status}
              options={leadStatuses.map((s) => ({
                value: s,
                label: leadStatusName[s],
                danger: s === "SPAM",
              }))}
            />
          </Panel>

          <Panel title="Request">
            {lead.items.length ? (
              <ul className="divide-y rounded-xl border">
                {lead.items.map((i) => (
                  <li
                    key={i.id}
                    className="flex items-start justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <span className="min-w-0">
                      {i.product ? (
                        <Link
                          href={`/product/${i.product.slug}`}
                          target="_blank"
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {i.productName}
                        </Link>
                      ) : (
                        <span className="font-medium">
                          {i.productName}{" "}
                          <span className="font-normal text-muted-foreground">
                            (removed)
                          </span>
                        </span>
                      )}
                      <span className="block text-xs text-muted-foreground">
                        {[
                          i.product?.brand?.name,
                          i.product?.sku && `SKU ${i.product.sku}`,
                          i.product?.priceMode === "FIXED" && i.product.price
                            ? `List ${formatPrice(i.product.price)}`
                            : i.product
                              ? "Price on request"
                              : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      × {i.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className={lead.items.length ? "mt-5" : undefined}>
              <DetailList
                items={[
                  {
                    label: "Service",
                    value: service,
                  },
                  {
                    label: "Category",
                    value: lead.categorySlug ? (
                      <Link
                        href={`/category/${lead.categorySlug}`}
                        target="_blank"
                        className="hover:text-primary hover:underline"
                      >
                        {lead.categorySlug}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Calibration",
                    value: lead.needsCalibration ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check
                          className="size-4 text-emerald-600"
                          aria-hidden="true"
                        />
                        Certificate requested
                      </span>
                    ) : null,
                  },
                  { label: "Sent from", value: lead.sourcePath },
                ]}
              />
            </div>

            {lead.message ? (
              <div className="mt-5">
                <h3 className="text-sm text-muted-foreground">Message</h3>
                <p className="mt-1.5 rounded-xl border bg-muted/30 px-4 py-3 text-sm whitespace-pre-wrap">
                  {lead.message}
                </p>
              </div>
            ) : null}
          </Panel>

          <Panel title="Activity">
            <NoteForm subject="LEAD" id={lead.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline
                entries={activities}
                created={{
                  at: lead.createdAt,
                  label: "Request sent from the website",
                }}
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Contact">
            <DetailList
              items={[
                { label: "Name", value: lead.name },
                { label: "Company", value: lead.company },
                {
                  label: "Phone",
                  value: (
                    <a
                      href={`tel:${lead.phone}`}
                      className="hover:text-primary"
                    >
                      {formatPhone(lead.phone)}
                    </a>
                  ),
                },
                {
                  label: "Email",
                  value: lead.email ? (
                    <a
                      href={`mailto:${lead.email}`}
                      className="hover:text-primary"
                    >
                      {lead.email}
                    </a>
                  ) : null,
                },
                { label: "City", value: lead.city },
                {
                  label: "Prefers",
                  value: contactPreferenceName[lead.preferredContact],
                },
              ]}
            />
          </Panel>
          {lead.notes ? (
            <Panel title="Earlier notes">
              <p className="text-sm whitespace-pre-wrap">{lead.notes}</p>
            </Panel>
          ) : null}
          {others.length ? (
            <Panel title="Other requests from this number">
              <ul className="space-y-2 text-sm">
                {others.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <Link
                      href={`/admin/leads/${o.id}`}
                      className="font-mono text-[13px] text-primary hover:underline"
                    >
                      {o.reference}
                    </Link>
                    <StatusBadge
                      status={o.status}
                      label={leadStatusName[o.status]}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
