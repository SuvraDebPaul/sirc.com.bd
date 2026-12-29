// src/app/(dashboard)/admin/purchases/[id]/page.tsx
// One purchase from order to payment: how far it is, its items with their real cost, the
// supplier's bill, what's been paid, the import costs, and its history.

import { Banknote, Mail, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  BillButton,
  DeletePurchase,
  PurchaseStatusTools,
} from "@/components/admin/purchases/purchase-actions";
import { CreditList } from "@/components/admin/sales/credit-list";
import { StepsCard } from "@/components/admin/sales/deal-flow";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { NameTile } from "@/components/admin/shared/lists/list-line";
import { Pill } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { btn, successNotice } from "@/components/admin/shared/styles";
import { PurchaseSerialsForm } from "@/components/admin/stock/stock-forms";
import { ReminderBox } from "@/components/admin/todo/todo-forms";
import {
  purchaseState,
  purchaseSteps,
} from "@/lib/admin/purchases/purchase-state";
import { getPurchase } from "@/lib/admin/purchases/purchases";
import { supplierPeople } from "@/lib/admin/purchases/suppliers";
import { getActivities } from "@/lib/admin/shared/activity";
import { purchaseSerials } from "@/lib/admin/stock/stock";
import { reminderFor } from "@/lib/admin/todo/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { shownLine } from "@/lib/catalog/naming";
import { dayOf, dhakaToday, formatDay } from "@/lib/dates";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { formatPercent } from "@/lib/quotations/totals";
import { UUID } from "@/lib/search-params";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Purchase" };

export default function PurchasePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <PurchaseView {...props} />
    </Suspense>
  );
}

async function PurchaseView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [p, serialRows, activities, staff, reminder, sp] = await Promise.all([
    getPurchase(id),
    purchaseSerials(id),
    getActivities("PURCHASE", id),
    requireStaff(),
    reminderFor("BILL", id),
    searchParams,
  ]);
  if (!p) notFound();
  const today = dhakaToday();
  const money = (n: number) => formatMoney(n, p.currency);
  const facts = {
    ...p,
    ordered: dayOf(p.orderDate),
    expected: p.expectedDate ? dayOf(p.expectedDate) : null,
    received: p.receivedDate ? dayOf(p.receivedDate) : null,
    due: p.dueDate ? dayOf(p.dueDate) : null,
  };
  const state = purchaseState(facts, today);
  const cancelled = p.status === "CANCELLED";
  const toPay = p.payable && p.balance > 0;
  const canPay =
    (p.status === "ORDERED" || p.status === "RECEIVED") && p.balance > 0;
  const receiving = p.status === "DRAFT" || p.status === "ORDERED";
  const overdue = toPay && facts.due !== null && facts.due < today;
  const main = supplierPeople(p.supplier.contacts)[0];
  const phone = main?.phone || p.supplier.phone;
  const email = main?.email || p.supplier.email;
  const sums: [string, string][] = [["Subtotal", money(p.subtotal)]];
  if (p.discount) sums.push(["Discount", money(-p.discount)]);
  if (p.freight) sums.push(["Freight", money(p.freight)]);
  if (p.vatAmount)
    sums.push([`VAT ${formatPercent(p.vatPercent)}%`, money(p.vatAmount)]);
  if (p.adjustment) sums.push(["Adjustment", money(p.adjustment)]);
  const after: [string, string][] = [];
  if (p.credited) after.push(["Credit notes", money(-p.credited)]);
  if (p.amountPaid) after.push(["Paid", money(-p.amountPaid)]);
  if (after.length) after.push(["Left to pay", money(Math.max(0, p.balance))]);

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? (
        <p className={successNotice}>Purchase saved.</p>
      ) : sp.cost ? (
        <p className={successNotice}>
          Import cost saved and shared over the items.
        </p>
      ) : null}
      <RecordHero
        back={{ href: "/admin/purchases", label: "Purchases" }}
        title={p.supplier.name}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[p.number, p.attention, p.supplier.country]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {phone ? (
              <HeroCall phone={phone} />
            ) : email ? (
              <a href={`mailto:${email}`} className={heroButton}>
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            <PdfButtons
              href={`/admin/purchases/${p.id}/pdf`}
              what="Purchase Order"
              className={heroButton}
            />
            {cancelled || p.credited ? null : (
              <Link
                href={`/admin/purchases/${p.id}/edit`}
                className={heroButton}
              >
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            )}
            {canPay ? (
              <Link
                href={`/admin/supplier-payments/new?purchase=${p.id}`}
                className={receiving ? heroButton : heroPrimary}
              >
                <Banknote className="size-4" aria-hidden="true" />
                Pay supplier
              </Link>
            ) : null}
            {receiving ? (
              <a href="#status" className={heroPrimary}>
                {p.status === "DRAFT" ? "Mark ordered" : "Goods received"}
              </a>
            ) : null}
          </>
        }
        facts={[
          { label: "Purchase total", value: money(p.total) },
          {
            label: "Left to pay",
            value: cancelled ? "Nothing" : money(Math.max(0, p.balance)),
          },
          { label: "Order date", value: formatDay(p.orderDate) },
          facts.received
            ? { label: "Received", value: formatDay(facts.received) }
            : {
                label: "Expected by",
                value: facts.expected ? formatDay(facts.expected) : "Not given",
              },
        ]}
      />

      {cancelled ? null : (
        <StepsCard
          title="Purchase progress"
          steps={purchaseSteps(facts, today)}
          className="mb-5"
        />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel title="Items">
            <ul className="-mt-2 divide-y divide-border/60">
              {p.items.map(shownLine).map((i) => (
                <li
                  key={i.id}
                  className="flex items-start gap-3.5 py-3.5 text-sm"
                >
                  <NameTile
                    name={i.name}
                    image={i.product?.images[0]?.url}
                    className="size-12 ring-1 ring-border/70 max-sm:hidden"
                  />
                  <div className="min-w-0 flex-1">
                    {i.product ? (
                      <Link
                        href={`/product/${i.product.slug}`}
                        target="_blank"
                        className="font-semibold underline-offset-4 hover:text-primary hover:underline"
                      >
                        {i.name}
                      </Link>
                    ) : (
                      <span className="font-semibold">{i.name}</span>
                    )}
                    <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">
                      {[
                        i.brand,
                        i.model && `Model ${i.model}`,
                        `${i.quantity.toLocaleString("en-US")}${i.unit ? ` ${i.unit}` : ""} × ${money(i.unitPrice)}`,
                        i.sentBack && `${i.sentBack} sent back`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {i.details ? (
                      <p className="mt-0.5 text-[13px] whitespace-pre-line text-muted-foreground">
                        {i.details}
                      </p>
                    ) : null}
                    <p className="mt-1 flex flex-wrap gap-x-3 text-[13px]">
                      {i.order ? (
                        <Link
                          href={`/admin/orders/${i.order.id}`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          For {i.order.number},{" "}
                          {i.order.company || i.order.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">For stock</span>
                      )}
                      {i.product ? (
                        <Link
                          href={`/admin/stock/${i.product.id}`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          See stock
                        </Link>
                      ) : null}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-semibold">{money(i.lineTotal)}</p>
                    {i.unitCost ? (
                      <p
                        className="mt-0.5 text-[13px] text-muted-foreground"
                        title="In taka, with import costs, for one unit"
                      >
                        real cost {formatPrice(i.unitCost)} each
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-1 ml-auto max-w-sm space-y-2 border-t border-border/60 pt-4 text-sm tabular-nums">
              {sums.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 border-t border-border/60 pt-3 font-semibold">
                <dt>Total</dt>
                <dd className="font-heading text-lg">{money(p.total)}</dd>
              </div>
              {after.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          {p.status === "RECEIVED" && serialRows.length ? (
            <Panel
              id="serials"
              title="Serial numbers"
              description="These goods are in stock now. Enter what's on each unit."
            >
              <PurchaseSerialsForm
                key={serialRows
                  .map((r) => [r.quantity, r.followed, ...r.here, ...r.gone])
                  .join("|")}
                purchaseId={p.id}
                rows={serialRows}
              />
            </Panel>
          ) : null}

          <Panel
            id="costs"
            title="Import and other costs"
            description="Freight, customs duty, C&F and transport paid to others for these goods."
            bodyClassName={p.costs.length ? "p-2" : undefined}
            actions={
              cancelled ? null : (
                <Link
                  href={`/admin/expenses/new?purchase=${p.id}`}
                  className={cn(btn, "shrink-0")}
                >
                  Add cost
                </Link>
              )
            }
          >
            {p.costs.length ? (
              <DocRows>
                {p.costs.map((c) => (
                  <DocRow
                    key={c.id}
                    href={`/admin/expenses/${c.id}`}
                    title={c.category}
                    note={[formatDay(c.date), c.payee, c.number]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    <span className="font-semibold tabular-nums">
                      {formatPrice(c.amount)}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            ) : (
              <p className="text-sm text-muted-foreground">None recorded.</p>
            )}
          </Panel>

          {p.status === "RECEIVED" ? (
            <Panel
              title="Goods sent back or price wrong"
              actions={
                p.credited < p.total ? (
                  <Link
                    href={`/admin/credit-notes/new?purchase=${p.id}`}
                    className={cn(btn, "shrink-0")}
                  >
                    Add their credit note
                  </Link>
                ) : undefined
              }
            >
              {p.creditNotes.length ? (
                <CreditList
                  rows={p.creditNotes.map((c) => ({
                    ...c,
                    href: `/admin/credit-notes/${c.id}`,
                    note: c.reason,
                    amount: money(-c.total),
                  }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No credit from the supplier on this purchase.
                </p>
              )}
            </Panel>
          ) : null}

          <Panel title="Notes and history">
            <NotesAndHistory
              subject="PURCHASE"
              id={p.id}
              entries={activities}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel id="status" title={receiving ? "Next step" : "Status"}>
            <PurchaseStatusTools
              id={p.id}
              number={p.number}
              status={p.status}
            />
            {p.status === "DRAFT" ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Send the PDF to the supplier, then mark it ordered. Payments can
                be recorded from then on.
              </p>
            ) : null}
          </Panel>

          <Panel
            id="bill"
            title="Their bill"
            description={
              p.billNumber ? undefined : "Add it when their invoice arrives."
            }
          >
            {p.billNumber && p.billDate && facts.due ? (
              <div className="mb-5">
                <Facts
                  items={[
                    { label: "Bill number", value: p.billNumber },
                    { label: "Bill date", value: formatDay(p.billDate) },
                    {
                      label: "Pay by",
                      value: (
                        <span className={overdue ? "text-destructive" : ""}>
                          {formatDay(facts.due)}
                        </span>
                      ),
                    },
                  ]}
                />
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {p.billFileName ? (
                <a
                  href={`/admin/purchases/${p.id}/bill`}
                  target="_blank"
                  rel="noopener"
                  title={p.billFileName}
                  className={btn}
                >
                  Open the bill
                </a>
              ) : null}
              {cancelled ? null : (
                <BillButton
                  id={p.id}
                  termDays={p.supplier.paymentTermDays}
                  bill={
                    p.billNumber && p.billDate && facts.due
                      ? {
                          number: p.billNumber,
                          date: dayOf(p.billDate),
                          due: facts.due,
                          fileName: p.billFileName,
                        }
                      : null
                  }
                />
              )}
            </div>
          </Panel>

          {toPay ? (
            <Panel title="Reminder">
              <ReminderBox
                kind="BILL"
                id={p.id}
                reminder={reminder}
                today={today}
              />
            </Panel>
          ) : null}

          <Panel
            title="Payments"
            bodyClassName={p.allocations.length ? "p-2" : undefined}
          >
            {p.allocations.length ? (
              <DocRows>
                {p.allocations.map((a) => (
                  <DocRow
                    key={a.payment.id}
                    href={`/admin/supplier-payments/${a.payment.id}`}
                    title={a.payment.number}
                    note={`${formatDay(a.payment.date)} · ${a.payment.mode}`}
                  >
                    <span className="text-right font-semibold tabular-nums">
                      {money(a.amount)}
                      {p.currency === TAKA ? null : (
                        <span className="block text-[13px] font-normal text-muted-foreground">
                          {formatPrice(a.amountTaka)}
                        </span>
                      )}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing paid yet.</p>
            )}
          </Panel>

          <Panel title="Real cost">
            <Facts
              items={[
                { label: "Goods", value: formatPrice(p.landed.goods) },
                {
                  label: "Import and other costs",
                  value: formatPrice(p.landed.extra),
                },
                { label: "Total in taka", value: formatPrice(p.landed.total) },
              ]}
            />
            <p className="mt-5 text-xs text-muted-foreground">
              {p.currency === TAKA
                ? "Shared over the items by their value."
                : `Paid amounts count at what left your account; the rest at ${p.exchangeRate} taka per ${p.currency}. Shared over the items by their value.`}
            </p>
          </Panel>

          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Supplier",
                  value: (
                    <Link
                      href={`/admin/suppliers/${p.supplier.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {p.supplier.name}
                    </Link>
                  ),
                },
                { label: "Attention", value: p.attention },
                { label: "Their quotation", value: p.reference },
                {
                  label: "Expected by",
                  value:
                    facts.received && facts.expected
                      ? formatDay(facts.expected)
                      : null,
                },
                { label: "Shipping", value: p.shipping },
                { label: "Payment terms", value: p.paymentTerms },
                { label: "Created by", value: p.createdBy?.name },
              ]}
            />
          </Panel>

          {staff.role === "ADMIN" &&
          !p.allocations.length &&
          !p.costs.length ? (
            <Panel title="More">
              <DeletePurchase id={p.id} number={p.number} />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins, and only while no payments or costs are on it.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
