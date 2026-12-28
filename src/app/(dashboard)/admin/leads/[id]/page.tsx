// src/app/(dashboard)/admin/leads/[id]/page.tsx
// One lead: who and what, how far the deal is, and everything said and done about it.

import {
  FilePlus2,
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
import { DocRow, DocRows } from "@/components/admin/doc-rows";
import { NameTile } from "@/components/admin/list-line";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm, StatusButtons } from "@/components/admin/record-forms";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/record-hero";
import { successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { ReminderBox } from "@/components/admin/todo-forms";
import { DetailList, Panel, StatusBadge } from "@/components/admin/ui";
import {
  formatDateTime,
  formatPhone,
  leadMessage,
  whatsappTo,
} from "@/lib/admin/format";
import {
  contactPreferenceName,
  leadKindName,
  leadSourceName,
  leadStatuses,
  leadStatusName,
  quotationState,
  quotationStatusName,
} from "@/lib/admin/labels";
import {
  getActivities,
  getLead,
  leadTopics,
  otherLeadsFor,
} from "@/lib/admin/queries";
import { reminderFor } from "@/lib/admin/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { caps, shownItem } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Lead" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function LeadPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <LeadView {...props} />
    </Suspense>
  );
}

async function LeadView({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const [staff, lead] = await Promise.all([requireStaff(), getLead(id)]);
  if (!lead) notFound();

  const [activities, reminder, others, topics, quotations] = await Promise.all([
    getActivities("LEAD", lead.id),
    reminderFor("LEAD", lead.id),
    otherLeadsFor(lead.phone, lead.id),
    leadTopics([lead]),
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
  ]);

  const { service, category } = topics(lead);
  const website = lead.source === "WEBSITE";
  const open = lead.status === "NEW" || lead.status === "CONTACTED";
  const latest = quotations[0];

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Lead saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/leads", label: "Leads" }}
        title={lead.company || lead.name}
        badge={
          <StatusBadge
            status={lead.status}
            label={leadStatusName[lead.status]}
          />
        }
        description={[
          lead.reference,
          lead.company && lead.name,
          leadKindName[lead.kind],
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <a href={`tel:${lead.phone}`} className={heroButton}>
              <Phone className="size-4" aria-hidden="true" />
              Call
            </a>
            <a
              href={whatsappTo(lead.phone, leadMessage(lead, staff.name))}
              target="_blank"
              rel="noopener noreferrer"
              className={heroButton}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
            {lead.email ? (
              <a
                href={`mailto:${lead.email}?subject=${encodeURIComponent(`Your quotation request ${lead.reference}`)}`}
                className={heroButton}
              >
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            <Link href={`/admin/leads/${lead.id}/edit`} className={heroButton}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
            <Link
              href={`/admin/quotations/new?lead=${lead.id}`}
              className={latest ? heroButton : heroPrimary}
            >
              <FilePlus2 className="size-4" aria-hidden="true" />
              {latest ? "Another quotation" : "Create quotation"}
            </Link>
          </>
        }
        facts={[
          {
            label: website ? "Received" : "Logged",
            value: formatDateTime(lead.createdAt),
          },
          {
            label: "Came from",
            value: `${leadSourceName[lead.source]}${lead.sourceDetail ? `: ${lead.sourceDetail}` : ""}`,
          },
          {
            label: "Salesperson",
            value: lead.assignedTo?.name ?? "Not assigned",
          },
          {
            label: "Quoted",
            value: latest ? formatPrice(latest.total) : "Not yet",
          },
        ]}
      />

      <DealFlowPanel
        anchor={{ lead: lead.id }}
        className="mb-5"
        skip={["/admin/quotations/new"]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel title="What they need">
            <div className="space-y-5">
              {lead.items.length ? (
                <ul className="-mx-3 -mt-2">
                  {lead.items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm"
                    >
                      <NameTile
                        name={shownItem(i)}
                        image={i.product?.images[0]?.url}
                        className="size-12 ring-1 ring-border/70"
                      />
                      <span className="min-w-0 flex-1">
                        {i.product ? (
                          <Link
                            href={`/product/${i.product.slug}`}
                            target="_blank"
                            className="font-semibold underline-offset-4 hover:text-primary hover:underline"
                          >
                            {shownItem(i)}
                          </Link>
                        ) : (
                          <span className="font-semibold">
                            {shownItem(i)}{" "}
                            <span className="font-normal text-muted-foreground">
                              (removed)
                            </span>
                          </span>
                        )}
                        <span className="mt-0.5 block text-[13px] text-muted-foreground">
                          {[
                            i.product?.brand && caps(i.product.brand.name),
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
                      <span className="shrink-0 rounded-lg bg-[#f3eeed] px-2.5 py-1 text-[13px] font-semibold tabular-nums">
                        <span className="sr-only">Quantity </span>× {i.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {service || lead.categorySlug || lead.needsCalibration ? (
                <DetailList
                  items={[
                    { label: "Service", value: service },
                    {
                      label: "Category",
                      value: lead.categorySlug ? (
                        <Link
                          href={`/category/${lead.categorySlug}`}
                          target="_blank"
                          className="hover:text-primary hover:underline"
                        >
                          {category}
                        </Link>
                      ) : null,
                    },
                    {
                      label: "Calibration",
                      value: lead.needsCalibration
                        ? "Certificate requested"
                        : null,
                    },
                  ]}
                />
              ) : null}
              {lead.message ? (
                <figure>
                  <figcaption className="text-[13px] text-muted-foreground">
                    Their message
                  </figcaption>
                  <blockquote className="mt-1.5 rounded-xl bg-[#f7f5f5] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {lead.message}
                  </blockquote>
                </figure>
              ) : null}
              {lead.items.length ||
              service ||
              lead.categorySlug ||
              lead.message ? null : (
                <p className="text-sm text-muted-foreground">
                  Nothing specific yet. Ask them, then add it with Edit.
                </p>
              )}
            </div>
          </Panel>

          {quotations.length ? (
            <Panel title="Quotations" bodyClassName="p-2">
              <DocRows>
                {quotations.map((q) => {
                  const state = quotationState(q.status, q.validUntil);
                  return (
                    <DocRow
                      key={q.id}
                      href={`/admin/quotations/${q.id}`}
                      title={q.number}
                      note={`Valid until ${formatDay(q.validUntil)}`}
                    >
                      <StatusBadge
                        status={state}
                        label={
                          q.orderId ? "Ordered" : quotationStatusName[state]
                        }
                      />
                      <span className="font-semibold tabular-nums">
                        {formatPrice(q.total)}
                      </span>
                    </DocRow>
                  );
                })}
              </DocRows>
            </Panel>
          ) : null}

          <Panel title="Notes and activity">
            <NoteForm subject="LEAD" id={lead.id} />
            <div className="mt-6 border-t border-border/60 pt-6">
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

        <div className="min-w-0 space-y-5">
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

          {open ? (
            <Panel title="Reminder">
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
                  className="rounded text-[13px] font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Customer record
                </Link>
              ) : null
            }
          >
            <Facts
              items={[
                { label: "Name", value: lead.name },
                { label: "Company", value: lead.company },
                {
                  label: "Phone",
                  value: (
                    <a
                      href={`tel:${lead.phone}`}
                      className="tabular-nums hover:text-primary"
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
                {
                  label: "Logged by",
                  value: website ? null : (lead.createdBy?.name ?? "Staff"),
                },
                { label: "Sent from", value: lead.sourcePath },
              ]}
            />
          </Panel>

          {lead.notes ? (
            <Panel title="Earlier notes">
              <p className="text-sm whitespace-pre-wrap">{lead.notes}</p>
            </Panel>
          ) : null}

          {others.length ? (
            <Panel title="Other leads from this number" bodyClassName="p-2">
              <DocRows>
                {others.map((o) => (
                  <DocRow
                    key={o.id}
                    href={`/admin/leads/${o.id}`}
                    title={o.reference}
                    note={formatDay(dhakaToday(o.createdAt))}
                  >
                    <StatusBadge
                      status={o.status}
                      label={leadStatusName[o.status]}
                    />
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
