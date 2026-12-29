// src/lib/admin/sales/refunds.ts
// Reads for the refund pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import type { PartyKind } from "@db/enums";
import { io } from "next/cache";
import { activeMoneyAccounts } from "@/lib/admin/accounts/money-accounts";
import { peekDocumentCounter } from "@/lib/admin/shared/numbering";
import { requireStaff } from "@/lib/auth/session";
import { dayDate, dayOf, dhakaToday } from "@/lib/dates";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import { round2, TAKA } from "@/lib/purchases/money";
import type { RefundFormValues } from "@/lib/returns/refund-form";
import { getSalesSettings } from "@/lib/settings";
import { partyKinds } from "./credit-notes";
import { advanceFigure, advancesOf, customerAdvances } from "./credit-source";

const UUID = /^[0-9a-f-]{36}$/i;
const nameOf = (c: { name: string; company: string | null }) =>
  c.company || c.name;

/** The figures above the refunds list. What they add up to is for admins only. */
export async function getRefundFigures() {
  const staff = await requireStaff();
  await io();
  const admin = staff.role === "ADMIN";
  const today = dhakaToday();
  const [year, advances] = await Promise.all([
    prisma.refund.findMany({
      where: {
        date: { gte: dayDate(`${today.slice(0, 4)}-01-01`) },
      },
      select: { kind: true, date: true, amountTaka: true },
    }),
    customerAdvances(),
  ]);
  const figure = (kind: PartyKind) => {
    const list = year.filter((r) => r.kind === kind);
    return {
      count: list.length,
      /** Null for staff. */
      taka: admin ? list.reduce((n, r) => n + r.amountTaka, 0) : null,
    };
  };
  return {
    staff,
    customers: figure("CUSTOMER"),
    suppliers: figure("SUPPLIER"),
    thisMonth: year.filter(
      (r) => dayOf(r.date).slice(0, 7) === today.slice(0, 7),
    ).length,
    advances: advanceFigure(advances, admin),
  };
}

export async function listRefunds(params: {
  q?: string;
  page?: string;
  status?: string;
}) {
  await requireStaff();
  const page = pageNumber(params.page);
  const kind = partyKinds.find((k) => k === params.status);
  const term = params.q?.trim().slice(0, 100);
  const like = { contains: term, mode: "insensitive" as const };
  const where: Prisma.RefundWhereInput = {
    ...(kind ? { kind } : {}),
    ...(term
      ? {
          OR: [
            { number: like },
            { reference: like },
            { customer: { OR: [{ name: like }, { company: like }] } },
            { supplier: { name: like } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    prisma.refund.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        kind: true,
        date: true,
        currency: true,
        amount: true,
        mode: true,
        reference: true,
        customer: { select: { name: true, company: true, phone: true } },
        supplier: { select: { name: true, phone: true } },
        allocations: {
          select: {
            payment: { select: { number: true } },
            supplierPayment: { select: { number: true } },
          },
        },
      },
    }),
    prisma.refund.count({ where }),
    prisma.refund.groupBy({ by: ["kind"], _count: true }),
  ]);
  return {
    rows: rows.map(({ customer, supplier, allocations, ...r }) => ({
      ...r,
      amount: Number(r.amount),
      party: customer ? nameOf(customer) : (supplier?.name ?? ""),
      /** The person, when the party is a company. */
      contact: customer?.company ? customer.name : null,
      phone: customer?.phone ?? supplier?.phone ?? null,
      /** The payments it came out of. */
      from: allocations.flatMap((a) => {
        const p = a.payment ?? a.supplierPayment;
        return p ? [p.number] : [];
      }),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    kind,
    counts: Object.fromEntries(
      counts.map((c) => [c.kind, c._count]),
    ) as Partial<Record<PartyKind, number>>,
  };
}

export async function getRefund(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const r = await prisma.refund.findUnique({
    where: { id },
    include: {
      customer: {
        select: { id: true, name: true, company: true, phone: true },
      },
      supplier: { select: { id: true, name: true, phone: true } },
      account: { select: { name: true } },
      recordedBy: { select: { name: true } },
      allocations: {
        select: {
          id: true,
          amount: true,
          payment: { select: { id: true, number: true, date: true } },
          supplierPayment: { select: { id: true, number: true, date: true } },
        },
      },
    },
  });
  if (!r) return null;
  const party = r.customer
    ? {
        id: r.customer.id,
        name: nameOf(r.customer),
        contact: r.customer.company ? r.customer.name : null,
        phone: r.customer.phone,
      }
    : r.supplier && { ...r.supplier, contact: null };
  if (!party) return null;
  return {
    ...r,
    date: dayOf(r.date),
    amount: Number(r.amount),
    party,
    allocations: r.allocations.flatMap((a) => {
      const p = a.payment ?? a.supplierPayment;
      return p
        ? [
            {
              id: a.id,
              amount: Number(a.amount),
              number: p.number,
              date: dayOf(p.date),
              href: a.payment
                ? `/admin/payments/${p.id}`
                : `/admin/supplier-payments/${p.id}`,
            },
          ]
        : [];
    }),
  };
}

/** The form: for a customer or supplier with an advance, or an edit. */
export async function refundValues(from: {
  id?: string;
  customer?: string;
  supplier?: string;
}): Promise<RefundFormValues | null> {
  await requireStaff();
  const [sales, active] = await Promise.all([
    getSalesSettings(),
    activeMoneyAccounts(),
  ]);
  const accounts = active.map((a) => ({ id: a.id, name: a.name }));
  const modes = sales.paymentModes;
  const freeOf = async (kind: PartyKind, id: string, without?: string) => {
    const by = new Map<string, { amount: number; taka: number }>();
    for (const a of await advancesOf(kind, id, without)) {
      const had = by.get(a.currency) ?? { amount: 0, taka: 0 };
      by.set(a.currency, {
        amount: round2(had.amount + a.left),
        taka: had.taka + a.leftTaka,
      });
    }
    return [...by].map(([currency, f]) => ({ currency, ...f }));
  };

  if (from.id) {
    if (!UUID.test(from.id)) return null;
    const r = await prisma.refund.findUnique({
      where: { id: from.id },
      include: {
        customer: { select: { id: true, name: true, company: true } },
        supplier: { select: { id: true, name: true } },
        account: { select: { id: true, name: true } },
      },
    });
    const party = r?.customer
      ? { id: r.customer.id, name: nameOf(r.customer) }
      : r?.supplier;
    if (!r || !party) return null;
    return {
      id: r.id,
      number: r.number,
      kind: r.kind,
      party,
      date: dayOf(r.date),
      currency: r.currency,
      amount: Number(r.amount),
      amountTaka: r.amountTaka,
      mode: r.mode,
      accountId: r.accountId,
      reference: r.reference ?? "",
      notes: r.notes ?? "",
      free: (await freeOf(r.kind, party.id, r.id)).filter(
        (f) => f.currency === r.currency,
      ),
      modes: modes.includes(r.mode) ? modes : [...modes, r.mode],
      // A switched-off account stays selectable on refunds already made from it
      accounts:
        r.account && !accounts.some((a) => a.id === r.account?.id)
          ? [...accounts, r.account]
          : accounts,
    };
  }

  const partyId = from.customer ?? from.supplier ?? "";
  if (!UUID.test(partyId)) return null;
  const kind: PartyKind = from.customer ? "CUSTOMER" : "SUPPLIER";
  const row =
    kind === "CUSTOMER"
      ? await prisma.customer.findUnique({
          where: { id: partyId },
          select: { id: true, name: true, company: true },
        })
      : await prisma.supplier
          .findUnique({
            where: { id: partyId },
            select: { id: true, name: true },
          })
          .then((s) => s && { ...s, company: null });
  if (!row) return null;
  const free = await freeOf(kind, partyId);
  const first = free[0] ?? { currency: TAKA, amount: 0, taka: 0 };
  return {
    id: null,
    number: (
      await peekDocumentCounter(
        kind === "CUSTOMER" ? "refund" : "supplierRefund",
      )
    ).preview,
    kind,
    party: {
      id: row.id,
      name: row.company || row.name,
    },
    date: dhakaToday(),
    currency: first.currency,
    amount: first.amount,
    amountTaka: first.taka,
    mode: modes[0] ?? "Cash",
    accountId: accounts[0]?.id ?? null,
    reference: "",
    notes: "",
    free,
    modes,
    accounts,
  };
}

/** Customers and suppliers holding or owing an advance: who a refund can be for. */
export async function refundable() {
  await requireStaff();
  const [payments, supplierPayments] = await Promise.all([
    prisma.paymentReceived.findMany({
      select: {
        amount: true,
        customer: { select: { id: true, name: true, company: true } },
        allocations: { select: { amount: true } },
        refunds: { select: { amount: true } },
      },
    }),
    prisma.supplierPayment.findMany({
      select: {
        amount: true,
        currency: true,
        supplier: { select: { id: true, name: true } },
        allocations: { select: { amount: true } },
        refunds: { select: { amount: true } },
      },
    }),
  ]);
  const rows = new Map<
    string,
    {
      kind: PartyKind;
      id: string;
      name: string;
      currency: string;
      amount: number;
    }
  >();
  const add = (
    kind: PartyKind,
    who: { id: string; name: string },
    currency: string,
    p: (typeof payments)[number] | (typeof supplierPayments)[number],
  ) => {
    const left = unusedOf(p);
    if (left <= 0) return;
    const key = `${who.id} ${currency}`;
    const had = rows.get(key);
    rows.set(key, {
      kind,
      id: who.id,
      name: who.name,
      currency,
      amount: round2((had?.amount ?? 0) + left),
    });
  };
  for (const p of payments)
    add("CUSTOMER", { id: p.customer.id, name: nameOf(p.customer) }, TAKA, p);
  for (const p of supplierPayments) add("SUPPLIER", p.supplier, p.currency, p);
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}
