// src/lib/admin/sales/payments.ts
// Reads for the Payments Received pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import { io } from "next/cache";
import { activeMoneyAccounts } from "@/lib/admin/accounts/money-accounts";
import { paymentDates, paymentTimes } from "@/lib/admin/shared/labels";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { requireStaff } from "@/lib/auth/session";
import { dayOf, dhakaToday } from "@/lib/dates";
import { normalisePhone } from "@/lib/forms/phone";
import { invoiceDue } from "@/lib/invoices/terms";
import type { PaymentFormValues } from "@/lib/payments/form";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import { getSalesSettings } from "@/lib/settings";
import { advanceFigure, customerAdvances } from "./credit-source";
import { customerPoChoices, openInvoicesFor } from "./payment-actions";

const UUID = /^[0-9a-f-]{36}$/i;

const openInvoices = {
  where: { status: { in: ["SENT", "PARTIALLY_PAID"] } },
} satisfies Prisma.Customer$invoicesArgs;

/** The figures above the payments list. What they add up to is for admins only. */
export async function getPaymentFigures() {
  const staff = await requireStaff();
  await io();
  const admin = staff.role === "ADMIN";
  const today = dhakaToday();
  const [month, last, advances, open] = await Promise.all([
    prisma.paymentReceived.findMany({
      where: { date: paymentDates("month") },
      select: { id: true, amount: true },
    }),
    prisma.paymentReceived.aggregate({
      where: { date: paymentDates("last") },
      _sum: { amount: true },
      _count: true,
    }),
    customerAdvances(),
    prisma.invoice.findMany({
      ...openInvoices,
      select: {
        status: true,
        dueDate: true,
        total: true,
        credited: true,
        amountPaid: true,
      },
    }),
  ]);
  const free = new Set(advances.map((a) => a.id));
  return {
    staff,
    month: {
      count: month.length,
      /** Null for staff. */
      taka: admin ? month.reduce((n, p) => n + p.amount, 0) : null,
    },
    monthAdvances: month.filter((p) => free.has(p.id)).length,
    last: {
      count: last._count,
      taka: admin ? (last._sum.amount ?? 0) : null,
    },
    advances: advanceFigure(advances, admin),
    open: {
      count: open.length,
      taka: admin ? open.reduce((n, i) => n + invoiceDue(i), 0) : null,
    },
    overdue: open.filter((i) => dayOf(i.dueDate) < today).length,
  };
}

/** Invoices this customer still has to pay: an advance can go on them. */
export async function openInvoiceCount(customerId: string) {
  await requireStaff();
  return prisma.invoice.count({ where: { ...openInvoices.where, customerId } });
}

export async function listPayments(params: {
  q?: string;
  page?: string;
  mode?: string;
  when?: string;
  /** "advance": only those with money left. */
  left?: string;
}) {
  await requireStaff();
  const page = pageNumber(params.page);
  const term = params.q?.trim().slice(0, 100);
  const phone = term ? normalisePhone(term) : null;
  const mode = params.mode?.trim().slice(0, 40) || undefined;
  const byPo = { number: { contains: term, mode: "insensitive" as const } };
  const when = paymentTimes.find((t) => t === params.when);
  const left = params.left === "advance";
  const where: Prisma.PaymentReceivedWhereInput = {
    ...(mode ? { mode } : {}),
    ...(when ? { date: paymentDates(when) } : {}),
    ...(left
      ? { id: { in: (await customerAdvances()).map((a) => a.id) } }
      : {}),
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
  const [rows, total, modes] = await Promise.all([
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
        customer: {
          select: {
            id: true,
            name: true,
            company: true,
            phone: true,
            _count: { select: { invoices: openInvoices } },
          },
        },
        po: { select: { number: true } },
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
  ]);
  return {
    rows: rows.map(({ refunds, ...r }) => ({
      ...r,
      unused: unusedOf({ ...r, refunds }),
      refunded: refunds.length > 0,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    mode,
    when,
    left,
    modes: modes.map((m) => ({ mode: m.mode, count: m._count })),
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
