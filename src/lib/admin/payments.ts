// src/lib/admin/payments.ts
// Reads for the Payments Received pages. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { normalisePhone } from "@/lib/forms/fields";
import type { PaymentFormValues } from "@/lib/payments/form";
import { prisma } from "@/lib/prisma";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import type { Prisma } from "../../../generated/prisma/client";
import { unusedOf } from "../payments/unused";
import { activeMoneyAccounts } from "./money-accounts";
import { peekDocumentCounter } from "./numbering";
import { customerPoChoices, openInvoicesFor } from "./payment-actions";
import { PAGE_SIZE } from "./queries";

const UUID = /^[0-9a-f-]{36}$/i;

export async function listPayments(params: {
  q?: string;
  page?: string;
  mode?: string;
}) {
  await requireStaff();
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const mode = params.mode?.trim().slice(0, 40) || undefined;
  const byPo = { number: { contains: term, mode: "insensitive" as const } };
  const where: Prisma.PaymentReceivedWhereInput = {
    ...(mode ? { mode } : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term.toUpperCase() } },
            { reference: { contains: term, mode: "insensitive" } },
            {
              customer: {
                OR: [
                  { name: { contains: term, mode: "insensitive" } },
                  { company: { contains: term, mode: "insensitive" } },
                  ...(phone ? [{ phone }] : []),
                ],
              },
            },
            {
              allocations: {
                some: {
                  invoice: {
                    OR: [
                      { number: { contains: term.toUpperCase() } },
                      { quotation: { customerPo: byPo } },
                      { order: { quotation: { customerPo: byPo } } },
                    ],
                  },
                },
              },
            },
            { po: byPo },
          ],
        }
      : {}),
  };
  const today = dhakaToday();
  const monthStart = new Date(`${today.slice(0, 8)}01T00:00:00Z`);
  const [rows, total, modes, thisMonth, allTime] = await Promise.all([
    prisma.paymentReceived.findMany({
      where,
      orderBy: [{ date: "desc" }, { number: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        date: true,
        amount: true,
        mode: true,
        reference: true,
        customer: { select: { id: true, name: true, company: true } },
        allocations: {
          select: { amount: true, invoice: { select: { number: true } } },
        },
        refunds: { select: { amount: true } },
      },
    }),
    prisma.paymentReceived.count({ where }),
    prisma.paymentReceived.groupBy({
      by: ["mode"],
      _count: true,
      orderBy: { mode: "asc" },
    }),
    prisma.paymentReceived.aggregate({
      where: { date: { gte: monthStart } },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.paymentReceived.aggregate({ _sum: { amount: true } }),
  ]);
  const [appliedAll, refundedAll] = await Promise.all([
    prisma.paymentAllocation.aggregate({ _sum: { amount: true } }),
    prisma.refund.aggregate({
      where: { kind: "CUSTOMER" },
      _sum: { amountTaka: true },
    }),
  ]);
  return {
    rows: rows.map(({ refunds, ...r }) => ({
      ...r,
      unused: unusedOf({ ...r, refunds }),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    mode,
    modes: modes.map((m) => ({ mode: m.mode, count: m._count })),
    summary: {
      thisMonth: thisMonth._sum.amount ?? 0,
      thisMonthCount: thisMonth._count,
      unused:
        (allTime._sum.amount ?? 0) -
        (appliedAll._sum.amount ?? 0) -
        (refundedAll._sum.amountTaka ?? 0),
    },
  };
}

/** The Record Payment form: new (for an invoice or a customer) or an existing payment. */
export async function paymentFormValues(from: {
  id?: string;
  invoice?: string;
  customer?: string;
  /** An advance against this customer PO. */
  po?: string;
}): Promise<PaymentFormValues | null> {
  await requireStaff();
  const [sales, accounts] = await Promise.all([
    getSalesSettings(),
    activeMoneyAccounts(),
  ]);
  const base = {
    modes: sales.paymentModes,
    accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
  };
  const label = (c: { name: string; company: string | null }) =>
    c.company || c.name;

  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const p = await prisma.paymentReceived.findUnique({
      where: { id: from.id },
      include: {
        customer: { select: { id: true, name: true, company: true } },
        account: { select: { id: true, name: true } },
      },
    });
    if (!p) return null;
    return {
      ...base,
      // A switched-off account stays selectable on payments already made into it
      accounts:
        p.account && !base.accounts.some((a) => a.id === p.account?.id)
          ? [...base.accounts, p.account]
          : base.accounts,
      modes: base.modes.includes(p.mode) ? base.modes : [...base.modes, p.mode],
      id: p.id,
      number: p.number,
      customer: { id: p.customer.id, label: label(p.customer) },
      date: dayOf(p.date),
      amount: p.amount,
      bankCharges: p.bankCharges,
      taxDeducted: p.taxDeducted,
      mode: p.mode,
      accountId: p.accountId,
      reference: p.reference ?? "",
      notes: p.notes ?? "",
      invoices: await openInvoicesFor(p.customerId, p.id),
      poId: p.poId,
      pos: await customerPoChoices(p.customerId),
    };
  }

  const blank: PaymentFormValues = {
    ...base,
    id: null,
    number: (await peekDocumentCounter("payment")).preview,
    customer: null,
    date: dhakaToday(),
    amount: 0,
    bankCharges: 0,
    taxDeducted: 0,
    mode: base.modes[0] ?? "Cash",
    accountId: base.accounts[0]?.id ?? null,
    reference: "",
    notes: "",
    invoices: [],
    poId: null,
    pos: [],
  };

  const invoice =
    from.invoice && UUID.test(from.invoice)
      ? await prisma.invoice.findUnique({
          where: { id: from.invoice },
          select: {
            id: true,
            customer: { select: { id: true, name: true, company: true } },
          },
        })
      : null;
  const po =
    !invoice && from.po && UUID.test(from.po)
      ? await prisma.customerPo.findUnique({
          where: { id: from.po },
          select: {
            id: true,
            customer: { select: { id: true, name: true, company: true } },
          },
        })
      : null;
  const customer =
    (invoice ?? po)
      ? (invoice ?? po)?.customer
      : from.customer && UUID.test(from.customer)
        ? await prisma.customer.findUnique({
            where: { id: from.customer },
            select: { id: true, name: true, company: true },
          })
        : null;
  if (!customer) return blank;

  const [invoices, pos] = await Promise.all([
    openInvoicesFor(customer.id),
    customerPoChoices(customer.id),
  ]);
  // Paying one invoice: its balance is the amount, applied to it in full
  const target = invoice ? invoices.find((i) => i.id === invoice.id) : null;
  return {
    ...blank,
    customer: { id: customer.id, label: label(customer) },
    amount: target?.balance ?? 0,
    poId: po?.id ?? null,
    pos,
    invoices: invoices.map((i) =>
      i.id === target?.id ? { ...i, applied: i.balance } : i,
    ),
  };
}
