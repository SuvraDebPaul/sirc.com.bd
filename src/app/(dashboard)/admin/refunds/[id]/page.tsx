// src/app/(dashboard)/admin/refunds/[id]/page.tsx
// One refund: which payment it came out of, its details and history.
import { MessageCircle, PencilLine, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DocRow, DocRows } from "@/components/admin/doc-rows";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { Facts, heroButton, RecordHero } from "@/components/admin/record-hero";
import { DeleteRefund } from "@/components/admin/refund-form";
import { successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { Panel, Pill } from "@/components/admin/ui";
import {
  formatDateTime,
  formatPhone,
  refundMessage,
  whatsappTo,
} from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { getRefund } from "@/lib/admin/refunds";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Refund" };

export default function RefundPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <RefundView {...props} />
    </Suspense>
  );
}

async function RefundView({ params, searchParams }: Props) {
  const { id } = await params;
  const [r, staff, sp] = await Promise.all([
    getRefund(id),
    requireStaff(),
    searchParams,
  ]);
  if (!r) notFound();
  const activities = await getActivities("REFUND", id);
  const customer = r.kind === "CUSTOMER";
  const money = (n: number) => formatMoney(n, r.currency);
  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Refund saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/refunds", label: "Refunds" }}
        title={r.party.name}
        badge={
          <Pill tone={customer ? "amber" : "green"}>
            {customer ? "Money out" : "Money in"}
          </Pill>
        }
        description={[
          r.number,
          r.party.contact,
          customer ? "Paid back to a customer" : "Paid back by a supplier",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {r.party.phone ? (
              <a href={`tel:${r.party.phone}`} className={heroButton}>
                <Phone className="size-4" aria-hidden="true" />
                Call
              </a>
            ) : null}
            {customer && r.party.phone ? (
              <a
                href={whatsappTo(
                  r.party.phone,
                  refundMessage(
                    { ...r, name: r.party.contact ?? r.party.name },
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
            <Link href={`/admin/refunds/${r.id}/edit`} className={heroButton}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
          </>
        }
        facts={[
          { label: "Amount", value: money(r.amount) },
          { label: "Date", value: formatDay(r.date) },
          { label: "Paid by", value: r.mode },
          {
            label: customer ? "Paid from" : "Paid into",
            value: r.account?.name ?? "No account chosen",
          },
        ]}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel
            title="Paid back out of"
            bodyClassName="p-2"
            description={
              customer
                ? "The customer's payments that weren't used on an invoice."
                : "Your payments to them that weren't used on a purchase."
            }
          >
            <DocRows>
              {r.allocations.map((a) => (
                <DocRow
                  key={a.id}
                  href={a.href}
                  title={a.number}
                  note={`${customer ? "Received" : "Paid"} ${formatDay(a.date)}`}
                >
                  <span className="font-semibold tabular-nums">
                    {money(a.amount)}
                  </span>
                </DocRow>
              ))}
            </DocRows>
          </Panel>
          <Panel title="Notes and history">
            <NoteForm subject="REFUND" id={r.id} />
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
                      href={`/admin/${customer ? "customers" : "suppliers"}/${r.party.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {r.party.name}
                    </Link>
                  ),
                },
                {
                  label: "Phone",
                  value: r.party.phone ? formatPhone(r.party.phone) : null,
                },
                {
                  label: "In taka",
                  value:
                    r.currency === TAKA
                      ? null
                      : `${formatPrice(r.amountTaka)} (1 ${r.currency} = ${round2(r.amountTaka / r.amount)})`,
                },
                { label: "Reference", value: r.reference },
                {
                  label: "Notes",
                  value: r.notes ? (
                    <span className="whitespace-pre-line">{r.notes}</span>
                  ) : null,
                },
                { label: "Recorded by", value: r.recordedBy?.name },
                { label: "Recorded", value: formatDateTime(r.createdAt) },
              ]}
            />
          </Panel>
          {staff.role === "ADMIN" ? (
            <Panel title="More">
              <DeleteRefund id={r.id} number={r.number} />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins; the money becomes an unused advance again.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
