// src/lib/admin/purchases/suppliers.ts
// Reads for the Suppliers pages. Every function checks the session itself.
import { PAGE_SIZE } from "@/lib/admin/shared/list-params";
import { pageNumber } from "@/lib/admin/shared/list-query";
import "server-only";
import type { Prisma } from "@db/client";
import { io } from "next/cache";
import { cache } from "react";
import { purchaseIsPayable } from "@/lib/admin/shared/labels";
import { requireStaff } from "@/lib/auth/session";
import { dayOf, dhakaToday } from "@/lib/dates";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import type {
  SupplierFormValues,
  SupplierHit,
  SupplierPerson,
} from "@/lib/purchases/form";
import { purchaseDue, round2 } from "@/lib/purchases/money";

const UUID = /^[0-9a-f-]{36}$/i;

/** The contact persons column, read defensively. */
export function supplierPeople(value: unknown): SupplierPerson[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((p) => {
    const text = (k: string) =>
      p && typeof p === "object" && typeof p[k as never] === "string"
        ? (p[k as never] as string)
        : "";
    return text("name")
      ? [
          {
            name: text("name"),
            designation: text("designation"),
            phone: text("phone"),
            email: text("email"),
          },
        ]
      : [];
  });
}

export const supplierHitSelect = {
  id: true,
  name: true,
  country: true,
  currency: true,
  paymentTermDays: true,
  contacts: true,
} as const;

export const toSupplierHit = (
  s: Prisma.SupplierGetPayload<{ select: typeof supplierHitSelect }>,
): SupplierHit => ({
  id: s.id,
  name: s.name,
  country: s.country,
  currency: s.currency,
  paymentTermDays: s.paymentTermDays,
  people: supplierPeople(s.contacts).map((p) =>
    p.designation ? `${p.name}, ${p.designation}` : p.name,
  ),
});

export const supplierTextWhere = (term: string): Prisma.SupplierWhereInput => ({
  OR: (["name", "country", "email", "phone", "taxId"] as const).map((f) => ({
    [f]: { contains: term, mode: "insensitive" },
  })),
});

/** What's owed and paid ahead, per currency ("USD" → 1200). */
export type SupplierBalance = {
  currency: string;
  /** Unpaid part of bills and received goods. */
  owed: number;
  /** Paid but not applied to a purchase. */
  advance: number;
};

export function balancesOf(
  purchases: {
    status: "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED";
    billNumber: string | null;
    currency: string;
    total: unknown;
    credited: unknown;
    amountPaid: unknown;
  }[],
  payments: {
    currency: string;
    amount: unknown;
    allocations: { amount: unknown }[];
    refunds: { amount: unknown }[];
  }[],
): SupplierBalance[] {
  const by = new Map<string, SupplierBalance>();
  const row = (currency: string) => {
    const r = by.get(currency) ?? { currency, owed: 0, advance: 0 };
    by.set(currency, r);
    return r;
  };
  for (const p of purchases)
    if (purchaseIsPayable(p)) row(p.currency).owed += purchaseDue(p);
  for (const p of payments) row(p.currency).advance += unusedOf(p);
  return [...by.values()]
    .map((r) => ({ ...r, owed: round2(r.owed), advance: round2(r.advance) }))
    .filter((r) => r.owed > 0 || r.advance > 0);
}

const balanceSelect = {
  purchases: {
    select: {
      status: true,
      billNumber: true,
      currency: true,
      total: true,
      credited: true,
      amountPaid: true,
    },
  },
  payments: {
    select: {
      currency: true,
      amount: true,
      allocations: { select: { amount: true } },
      refunds: { select: { amount: true } },
    },
  },
} as const;

export const supplierViews = ["local", "import", "off"] as const;
export type SupplierView = (typeof supplierViews)[number];

/** Suppliers with something open: money to pay, an advance, or goods on the way. */
export const supplierShows = ["owed", "advance", "waiting"] as const;
export type SupplierShow = (typeof supplierShows)[number];

export const supplierShowName: Record<SupplierShow, string> = {
  owed: "You owe them",
  advance: "They hold an advance",
  waiting: "Goods on the way",
};

/** What's open with each supplier, in taka at each document's own rate. Read once per page. */
const supplierOpen = cache(async () => {
  const today = dhakaToday();
  const [purchases, payments] = await Promise.all([
    prisma.purchase.findMany({
      where: {
        OR: [
          { status: "ORDERED" },
          {
            status: "RECEIVED",
            creditClosed: false,
            amountPaid: { lt: prisma.purchase.fields.total },
          },
        ],
      },
      select: {
        supplierId: true,
        status: true,
        billNumber: true,
        dueDate: true,
        expectedDate: true,
        exchangeRate: true,
        total: true,
        credited: true,
        amountPaid: true,
      },
    }),
    prisma.supplierPayment.findMany({
      select: {
        supplierId: true,
        amount: true,
        amountTaka: true,
        allocations: { select: { amount: true } },
        refunds: { select: { amount: true } },
      },
    }),
  ]);
  const by = new Map<
    string,
    {
      owed: number;
      /** Bills past their pay-by date. */
      late: number;
      advance: number;
      /** Purchases not received yet, and how many of them should have been here. */
      waiting: number;
      delayed: number;
    }
  >();
  const at = (id: string) => {
    const r = by.get(id) ?? {
      owed: 0,
      late: 0,
      advance: 0,
      waiting: 0,
      delayed: 0,
    };
    by.set(id, r);
    return r;
  };
  for (const p of purchases) {
    const r = at(p.supplierId);
    const due = purchaseDue(p);
    if (purchaseIsPayable(p) && due > 0) {
      r.owed += due * Number(p.exchangeRate);
      if (p.dueDate && dayOf(p.dueDate) < today) r.late++;
    }
    if (p.status === "ORDERED") {
      r.waiting++;
      if (p.expectedDate && dayOf(p.expectedDate) < today) r.delayed++;
    }
  }
  for (const p of payments) {
    const left = unusedOf(p);
    if (left > 0)
      at(p.supplierId).advance += (left / Number(p.amount)) * p.amountTaka;
  }
  return by;
});

const supplierViewWhere: Record<SupplierView, Prisma.SupplierWhereInput> = {
  local: { kind: "LOCAL", isActive: true },
  import: { kind: "IMPORT", isActive: true },
  off: { isActive: false },
};

/** The figures above the suppliers list. What they add up to is for admins only. */
export async function getSupplierFigures() {
  const staff = await requireStaff();
  await io();
  const [local, abroad, off, by] = await Promise.all([
    prisma.supplier.count({ where: supplierViewWhere.local }),
    prisma.supplier.count({ where: supplierViewWhere.import }),
    prisma.supplier.count({ where: supplierViewWhere.off }),
    supplierOpen(),
  ]);
  const open = [...by.values()];
  const money = (key: "owed" | "advance") => {
    const list = open.filter((r) => r[key] > 0);
    return {
      count: list.length,
      /** Null for staff. */
      taka:
        staff.role === "ADMIN"
          ? Math.round(list.reduce((n, r) => n + r[key], 0))
          : null,
    };
  };
  const sum = (key: "late" | "waiting" | "delayed") =>
    open.reduce((n, r) => n + r[key], 0);
  return {
    staff,
    counts: { local, import: abroad, off },
    owed: money("owed"),
    /** Bills past their pay-by date. */
    late: sum("late"),
    advance: money("advance"),
    waiting: {
      suppliers: open.filter((r) => r.waiting).length,
      purchases: sum("waiting"),
      delayed: sum("delayed"),
    },
  };
}

export async function listSuppliers(params: {
  q?: string;
  page?: string;
  status?: string;
  show?: string;
}) {
  await requireStaff();
  const page = pageNumber(params.page);
  const view = supplierViews.find((v) => v === params.status);
  const show = supplierShows.find((v) => v === params.show);
  const by = await supplierOpen();
  const term = params.q?.trim().slice(0, 100);
  const where: Prisma.SupplierWhereInput = {
    ...(view ? supplierViewWhere[view] : {}),
    ...(show
      ? {
          id: { in: [...by].flatMap(([id, r]) => (r[show] > 0 ? [id] : [])) },
        }
      : {}),
    ...(term ? supplierTextWhere(term) : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        kind: true,
        country: true,
        contacts: true,
        phone: true,
        email: true,
        isActive: true,
        ...balanceSelect,
      },
    }),
    prisma.supplier.count({ where }),
  ]);
  const latest = await prisma.purchase.findMany({
    where: {
      supplierId: { in: rows.map((s) => s.id) },
      status: { not: "CANCELLED" },
    },
    orderBy: [{ orderDate: "desc" }, { number: "desc" }],
    distinct: ["supplierId"],
    select: {
      supplierId: true,
      orderDate: true,
      items: {
        orderBy: { position: "asc" },
        take: 1,
        select: { name: true },
      },
      _count: { select: { items: true } },
    },
  });
  const last = new Map(latest.map((p) => [p.supplierId, p]));
  return {
    rows: rows.map(({ purchases, payments, contacts, ...s }) => {
      const p = last.get(s.id);
      return {
        ...s,
        main: supplierPeople(contacts)[0] ?? null,
        orders: purchases.filter((p) => p.status !== "CANCELLED").length,
        balances: balancesOf(purchases, payments),
        late: by.get(s.id)?.late ?? 0,
        waiting: by.get(s.id)?.waiting ?? 0,
        delayed: by.get(s.id)?.delayed ?? 0,
        last: p
          ? {
              on: dayOf(p.orderDate),
              what: p.items[0]?.name ?? "",
              more: p._count.items - p.items.length,
            }
          : null,
      };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    show,
  };
}

export async function getSupplier(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const s = await prisma.supplier.findUnique({
    where: { id },
    include: {
      purchases: {
        orderBy: [{ orderDate: "desc" }, { number: "desc" }],
        select: {
          id: true,
          number: true,
          status: true,
          orderDate: true,
          expectedDate: true,
          billNumber: true,
          dueDate: true,
          currency: true,
          total: true,
          credited: true,
          amountPaid: true,
        },
      },
      payments: {
        orderBy: [{ date: "desc" }, { number: "desc" }],
        select: {
          id: true,
          number: true,
          date: true,
          mode: true,
          currency: true,
          amount: true,
          amountTaka: true,
          allocations: { select: { amount: true } },
          refunds: { select: { amount: true } },
        },
      },
    },
  });
  if (!s) return null;
  const today = dhakaToday();
  const waiting = s.purchases.filter((p) => p.status === "ORDERED");
  return {
    ...s,
    /** Purchases not received yet, and how many of them should have been here. */
    waiting: waiting.length,
    delayed: waiting.filter(
      (p) => p.expectedDate && dayOf(p.expectedDate) < today,
    ).length,
    /** Bills past their pay-by date. */
    late: s.purchases.filter(
      (p) =>
        purchaseIsPayable(p) &&
        purchaseDue(p) > 0 &&
        p.dueDate &&
        dayOf(p.dueDate) < today,
    ).length,
    people: supplierPeople(s.contacts),
    balances: balancesOf(s.purchases, s.payments),
    purchases: s.purchases.map((p) => ({
      ...p,
      total: Number(p.total),
      amountPaid: Number(p.amountPaid),
      balance: purchaseDue(p),
      credited: Number(p.credited),
      payable: purchaseIsPayable(p),
    })),
    payments: s.payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
      unused: unusedOf(p),
    })),
  };
}

export async function supplierValues(
  id: string,
): Promise<SupplierFormValues | null> {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const s = await prisma.supplier.findUnique({ where: { id } });
  if (!s) return null;
  return {
    id: s.id,
    name: s.name,
    kind: s.kind,
    country: s.country ?? "",
    currency: s.currency,
    contacts: supplierPeople(s.contacts),
    email: s.email ?? "",
    phone: s.phone ?? "",
    website: s.website ?? "",
    address: s.address ?? "",
    taxId: s.taxId ?? "",
    paymentTermDays: s.paymentTermDays,
    bankDetails: s.bankDetails ?? "",
    remarks: s.remarks ?? "",
    isActive: s.isActive,
  };
}
