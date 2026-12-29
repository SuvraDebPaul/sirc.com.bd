// src/components/admin/after-sales/repair-papers.tsx
// The papers that go with repaired equipment, in the order they're handed over: challan,
// service report, warranty, invoice, payment. Each line opens the paper, or makes it.
import { Check, Minus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { btn, primary } from "@/components/admin/shared/styles";
import type { RepairView } from "@/lib/admin/after-sales/repairs";
import {
  deliveryStatusName,
  invoiceState,
  invoiceStatusName,
} from "@/lib/admin/shared/labels";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { invoiceDue } from "@/lib/invoices/terms";
import { challanFrom } from "@/lib/repairs/repairs";
import { cn } from "@/lib/utils";
import { ReturnForm } from "./repair-steps";

const link = "font-medium text-foreground tabular-nums hover:text-primary";

type Paper = {
  title: string;
  /** "none": this job doesn't have it. */
  state: "done" | "todo" | "none";
  note: ReactNode;
  /** What makes it, or has to be done first. */
  make?: { href: string; label: string };
  /** Where its PDFs are, and its name on their buttons. */
  pdf?: { href: string; what: string };
};

function papersOf(r: RepairView): Paper[] {
  const from = challanFrom(r);
  const { quotation: q, challan } = r;
  const certificate = r.certificates.find((c) => !c.voidedAt);
  const due = r.invoices.find((i) => i.status !== "DRAFT" && invoiceDue(i) > 0);
  const draft = r.invoices.find((i) => i.status === "DRAFT");
  const receipts = new Map(
    r.invoices.flatMap((i) =>
      i.allocations.map((a) => [a.payment.id, a.payment.number] as const),
    ),
  );
  /** Why there's nothing to invoice. */
  const free = r.free
    ? "Free of charge"
    : r.outcome === "REPAIRED"
      ? "The sales order was cancelled"
      : "Not repaired, so nothing to pay";
  /** The price has to be on a sales order before the challan and the invoice. */
  const price = q
    ? {
        note: `Quotation ${q.number} has to become a sales order first.`,
        make: {
          href: `/admin/quotations/${q.id}${q.status === "DRAFT" ? "" : "#convert"}`,
          label: q.status === "DRAFT" ? "Send quotation" : "Make sales order",
        },
      }
    : {
        note: "Write the agreed price on a quotation first: the sales order, challan and invoice are made from it.",
        make: {
          href: `/admin/quotations/new?repair=${r.id}`,
          label: "Make quotation",
        },
      };

  return [
    challan
      ? {
          title: "Delivery challan",
          state: "done",
          note: (
            <>
              <Link href={`/admin/deliveries/${challan.id}`} className={link}>
                {challan.number}
              </Link>
              <StatusBadge
                status={challan.status}
                label={deliveryStatusName[challan.status]}
              />
            </>
          ),
          pdf: { href: `/admin/deliveries/${challan.id}/pdf`, what: "Challan" },
        }
      : {
          title: "Delivery challan",
          state: "todo",
          ...(from === "PRICE"
            ? price
            : {
                note:
                  from === "ORDER"
                    ? `From sales order ${q?.order?.number}`
                    : "With the serial number and what came with it",
                make: {
                  href:
                    from === "ORDER"
                      ? `/admin/deliveries/new?order=${q?.order?.id}`
                      : `/admin/deliveries/new?repair=${r.id}`,
                  label: "Make challan",
                },
              }),
        },
    {
      title: "Service report",
      state: "done",
      note: "What was wrong and what was done",
      pdf: {
        href: `/admin/repairs/${r.id}/pdf/report`,
        what: "Service Report",
      },
    },
    certificate
      ? {
          title: "Warranty certificate",
          state: "done",
          note: (
            <>
              <Link
                href={`/admin/warranties/${certificate.id}`}
                className={link}
              >
                {certificate.number}
              </Link>
              <span>until {formatDay(certificate.endDate)}</span>
            </>
          ),
          pdf: {
            href: `/admin/warranties/${certificate.id}/pdf`,
            what: "Certificate",
          },
        }
      : r.outcome !== "REPAIRED"
        ? {
            title: "Warranty certificate",
            state: "none",
            note: "Not repaired, so no warranty",
          }
        : r.serial
          ? {
              title: "Warranty certificate",
              state: "todo",
              note: "For the repair, 6 months at most",
              make: {
                href: `/admin/warranties/new?repair=${r.id}`,
                label: "Make certificate",
              },
            }
          : {
              title: "Warranty certificate",
              state: "todo",
              note: "Needs a serial number",
              make: {
                href: `/admin/repairs/${r.id}/edit`,
                label: "Add serial number",
              },
            },
    ...(r.invoices.length
      ? r.invoices.map((i): Paper => {
          const st = invoiceState(i.status, i.dueDate);
          return {
            title: "Invoice",
            state: "done",
            note: (
              <>
                <Link href={`/admin/invoices/${i.id}`} className={link}>
                  {i.number}
                </Link>
                <span className="tabular-nums">{formatPrice(i.total)}</span>
                <StatusBadge status={st} label={invoiceStatusName[st]} />
              </>
            ),
            pdf: { href: `/admin/invoices/${i.id}/pdf`, what: "Invoice" },
          };
        })
      : [
          from === "ORDER"
            ? ({
                title: "Invoice",
                state: "todo",
                note: `From sales order ${q?.order?.number}`,
                make: {
                  href: `/admin/invoices/new?order=${q?.order?.id}`,
                  label: "Make invoice",
                },
              } satisfies Paper)
            : ({
                title: "Invoice",
                state: from === "PRICE" ? "todo" : "none",
                note: from === "PRICE" ? "After the sales order" : free,
              } satisfies Paper),
        ]),
    {
      title: "Payment",
      ...(due
        ? {
            state: "todo",
            note: `${formatPrice(invoiceDue(due))} to receive`,
            make: {
              href: `/admin/payments/new?invoice=${due.id}`,
              label: "Receive payment",
            },
          }
        : draft
          ? {
              state: "todo",
              note: `Invoice ${draft.number} is still a draft`,
              make: {
                href: `/admin/invoices/${draft.id}`,
                label: "Open invoice",
              },
            }
          : r.invoices.length
            ? {
                state: "done",
                note: receipts.size
                  ? [...receipts].map(([id, number]) => (
                      <Link
                        key={id}
                        href={`/admin/payments/${id}`}
                        className={link}
                      >
                        {number}
                      </Link>
                    ))
                  : "Nothing left to pay",
              }
            : from === "JOB"
              ? { state: "none", note: free }
              : { state: "todo", note: "After the invoice" }),
    },
  ];
}

export function RepairPapers({ r }: { r: RepairView }) {
  const papers = papersOf(r);
  const first = papers.findIndex((p) => p.state === "todo" && p.make);
  const open = r.challan && r.challan.status !== "DELIVERED" ? r.challan : null;
  const back = r.stage !== "RETURNED";
  const form = (
    <ReturnForm
      id={r.id}
      from={r.finishedOn ?? r.receivedOn}
      contact={r.name}
    />
  );
  return (
    <>
      <ol className="-my-4 divide-y divide-border/60">
        {papers.map((p, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
            key={i}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4"
          >
            <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
              <span
                className={cn(
                  "mt-px grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
                  p.state === "done"
                    ? "bg-emerald-600 text-white"
                    : i === first
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {p.state === "done" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : p.state === "none" ? (
                  <Minus className="size-3.5" aria-hidden="true" />
                ) : (
                  i + 1
                )}
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    p.state === "none" && "text-muted-foreground",
                  )}
                >
                  {p.title}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                  {p.note}
                </div>
              </div>
            </div>
            {p.pdf ? (
              <div className="flex flex-wrap gap-2 max-sm:pl-9">
                <PdfButtons {...p.pdf} />
              </div>
            ) : p.make ? (
              <Link
                href={p.make.href}
                className={cn(
                  i === first ? cn(primary, "h-9 px-3.5") : btn,
                  "max-sm:ml-9",
                )}
              >
                {p.make.label}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
      {back ? (
        <div className="mt-4 border-t border-border/60 pt-5">
          {open ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 basis-60 text-sm">
                When the customer has it, mark challan {open.number} delivered.
                This job is then returned too.
              </p>
              <Link
                href={`/admin/deliveries/${open.id}#status`}
                className={primary}
              >
                Hand it over
              </Link>
            </div>
          ) : r.challan ? (
            form
          ) : (
            <details>
              <summary className="w-fit cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                Give it back without a challan
              </summary>
              <div className="mt-4">{form}</div>
            </details>
          )}
        </div>
      ) : null}
    </>
  );
}
