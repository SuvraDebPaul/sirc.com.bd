// src/lib/admin/suppliers.ts
// Reads for the Suppliers pages. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { unusedOf } from "@/lib/payments/unused";
import { prisma } from "@/lib/prisma";
import type {
  SupplierFormValues,
  SupplierHit,
  SupplierPerson,
} from "@/lib/purchases/form";
import { purchaseDue, round2 } from "@/lib/purchases/money";
import type { Prisma } from "../../../generated/prisma/client";
import { purchaseIsPayable } from "./labels";
import { PAGE_SIZE } from "./queries";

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

export async function listSuppliers(params: {
  q?: string;
  page?: string;
  status?: string;
}) {
  await requireStaff();
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const view = supplierViews.find((v) => v === params.status);
  const term = params.q?.trim().slice(0, 100);
  const viewWhere: Record<SupplierView, Prisma.SupplierWhereInput> = {
    local: { kind: "LOCAL", isActive: true },
    import: { kind: "IMPORT", isActive: true },
    off: { isActive: false },
  };
  const where: Prisma.SupplierWhereInput = {
    ...(view ? viewWhere[view] : {}),
    ...(term ? supplierTextWhere(term) : {}),
  };
  const [rows, total, all, local, abroad, off] = await Promise.all([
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
    prisma.supplier.count(),
    prisma.supplier.count({ where: viewWhere.local }),
    prisma.supplier.count({ where: viewWhere.import }),
    prisma.supplier.count({ where: viewWhere.off }),
  ]);
  return {
    rows: rows.map(({ purchases, payments, contacts, ...s }) => ({
      ...s,
      main: supplierPeople(contacts)[0] ?? null,
      orders: purchases.filter((p) => p.status !== "CANCELLED").length,
      balances: balancesOf(purchases, payments),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    view,
    all,
    counts: { local, import: abroad, off } as Record<SupplierView, number>,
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
  return {
    ...s,
    people: supplierPeople(s.contacts),
    balances: balancesOf(s.purchases, s.payments),
    purchases: s.purchases.map((p) => ({
      ...p,
      total: Number(p.total),
      amountPaid: Number(p.amountPaid),
      balance: purchaseDue(p),
      credited: Number(p.credited),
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
