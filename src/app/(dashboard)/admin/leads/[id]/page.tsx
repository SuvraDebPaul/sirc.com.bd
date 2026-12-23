// src/app/(dashboard)/admin/leads/[id]/page.tsx

import {
  AlarmClock,
  Check,
  FilePlus2,
  FileSignature,
  Mail,
  MessageCircle,
  PencilLine,
  Phone,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm, StatusButtons } from "@/components/admin/record-forms";
import { btn, primary, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { ReminderBox } from "@/components/admin/todo-forms";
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
  leadSourceName,
  leadStatuses,
  leadStatusName,
  quotationState,
  quotationStatusName,
} from "@/lib/admin/labels";
import { getActivities, getLead, otherLeadsFor } from "@/lib/admin/queries";
import { reminderFor } from "@/lib/admin/todo";
import { formatPrice } from "@/lib/catalog/format";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Lead" };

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

export default function LeadPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <LeadView {...props} />
    </Suspense>
  );
}

async function LeadView({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const lead = await getLead(id);
  if (!lead) notFound();

  const [activities, reminder, others, service, quotations] = await Promise.all(
    [
      getActivities("LEAD", lead.id),
      reminderFor("LEAD", lead.id),
      otherLeadsFor(lead.phone, lead.id),
      lead.service ? serviceName(lead.service) : null,
      prisma.quotation.findMany({
        where: { quoteRequestId: lead.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          validUntil: true,
          orderId: true,
        },
      }),
    ],
  );

  const website = lead.source === "WEBSITE";

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Lead saved.</p> : null}
      <PageHeader
        section="/admin/leads/x"
        back={{ href: "/admin/leads", label: "Leads" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{lead.reference}</span>
            <StatusBadge
              status={lead.status}
              label={leadStatusName[lead.status]}
            />
          </span>
        }
        description={`${leadKindName[lead.kind]} lead · ${leadSourceName[lead.source]} · ${website ? "received" : `logged by ${lead.createdBy?.name ?? "staff"}`} ${formatDateTime(lead.createdAt)}`}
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
            <Link href={`/admin/leads/${lead.id}/edit`} className={btn}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
            <Link
              href={`/admin/quotations/new?lead=${lead.id}`}
              className={quotations.length ? btn : primary}
            >
              <FilePlus2 className="size-4" aria-hidden="true" />
              {quotations.length ? "Another quotation" : "Create quotation"}
            </Link>
          </>
        }
      />

      <DealFlowPanel anchor={{ lead: lead.id }} className="mb-6" />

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

          <Panel title="Enquiry">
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
                  {
                    label: "Source",
                    value: `${leadSourceName[lead.source]}${lead.sourceDetail ? `: ${lead.sourceDetail}` : ""}`,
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

          {quotations.length ? (
            <Panel title="Quotations" icon={FileSignature}>
              <ul className="-my-2 divide-y">
                {quotations.map((q) => {
                  const state = quotationState(q.status, q.validUntil);
                  return (
                    <li
                      key={q.id}
                      className="relative flex items-center justify-between gap-4 py-2.5 text-sm"
                    >
                      <span className="min-w-0">
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                        >
                          {q.number}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          Valid until {formatDay(q.validUntil)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="font-medium tabular-nums">
                          {formatPrice(q.total)}
                        </span>
                        <StatusBadge
                          status={state}
                          label={
                            q.orderId ? "Ordered" : quotationStatusName[state]
                          }
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <Panel title="Activity">
            <NoteForm subject="LEAD" id={lead.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline
                entries={activities}
                created={
                  website
                    ? {
                        at: lead.createdAt,
                        label: "Quotation request sent from the website",
                      }
                    : undefined
                }
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          {lead.status === "NEW" || lead.status === "CONTACTED" ? (
            <Panel title="Reminder" icon={AlarmClock}>
              <ReminderBox
                kind="LEAD"
                id={lead.id}
                reminder={reminder}
                today={dhakaToday()}
              />
            </Panel>
          ) : null}

          <Panel
            title="Contact"
            actions={
              lead.customerId ? (
                <Link
                  href={`/admin/customers/${lead.customerId}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Customer record
                </Link>
              ) : null
            }
          >
            <DetailList
              items={[
                { label: "Name", value: lead.name },
                { label: "Company", value: lead.company },
                {
                  label: "Salesperson",
                  value: lead.assignedTo
                    ? `${lead.assignedTo.name}${lead.assignedTo.designation ? `, ${lead.assignedTo.designation}` : ""}`
                    : "Not assigned",
                },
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
            <Panel title="Other leads from this number">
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
