// src/lib/admin/credit-source.ts
// What can still be credited on an invoice or a purchase, and the advances that can still be
// paid back. Used by the forms and, inside the transaction, by the saves. Not a "use server"
// file: callers check the session.
import "server-only";
import { shownName } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { round2, TAKA } from "@/lib/purchases/money";
import { dayOf } from "@/lib/quotations/dates";
import { type CreditSource, shareOut } from "@/lib/returns/credit";
import type { PartyKind } from "../../../generated/prisma/enums";
import { type Db, onShelf } from "./stock-levels";

const UUID = /^[0-9a-f-]{36}$/i;

/** Customers' payments with money on no invoice and not paid back, oldest first. */
export async function customerAdvances(db: Db = prisma) {
  return db.$queryRaw<{ id: string; customerId: string; left: number }[]>`
    SELECT * FROM (
      SELECT p.id, p."customerId", p.date,
        (p.amount - COALESCE(a.n, 0) - COALESCE(r.n, 0))::float8 AS "left"
      FROM payments_received p
      LEFT JOIN (
        SELECT "paymentId", SUM(amount) AS n
        FROM payment_allocations GROUP BY 1
      ) a ON a."paymentId" = p.id
      LEFT JOIN (
        SELECT "paymentId", SUM(amount) AS n
        FROM refund_allocations WHERE "paymentId" IS NOT NULL GROUP BY 1
      ) r ON r."paymentId" = p.id
    ) x
    WHERE "left" > 0
    ORDER BY date, id`;
}

/** The advances as one figure; the taka is for admins only. */
export const advanceFigure = (
  rows: Awaited<ReturnType<typeof customerAdvances>>,
  admin: boolean,
) => ({
  count: rows.length,
  customers: new Set(rows.map((r) => r.customerId)).size,
  taka: admin ? rows.reduce((n, r) => n + r.left, 0) : null,
});

const creditItems = {
  select: { quantity: true, amount: true },
} as const;

const sum = <T>(rows: T[], of: (r: T) => unknown) =>
  round2(rows.reduce((n, r) => n + Number(of(r)), 0));

/** Credited for delivery and other charges (+), and the document's own rounding (−). */
function besidesLines(
  notes: {
    items: {
      invoiceItemId: string | null;
      purchaseItemId: string | null;
      amount: unknown;
    }[];
  }[],
) {
  const other = notes
    .flatMap((n) => n.items)
    .filter((i) => !i.invoiceItemId && !i.purchaseItemId)
    .map((i) => Number(i.amount));
  return {
    extra: sum(other, (n) => Math.max(0, n)),
    lowered: sum(other, (n) => Math.max(0, -n)),
  };
}

const notesSelect = {
  select: {
    net: true,
    vatAmount: true,
    aitAmount: true,
    items: {
      select: { invoiceItemId: true, purchaseItemId: true, amount: true },
    },
  },
} as const;

/** Null when it's gone; an error when it can't be credited. */
export async function creditSource(
  kind: PartyKind,
  id: string,
  db: Db = prisma,
): Promise<CreditSource | { error: string } | null> {
  if (!UUID.test(id)) return null;
  return kind === "CUSTOMER" ? invoiceSource(id, db) : purchaseSource(id, db);
}

async function invoiceSource(id: string, db: Db) {
  const inv = await db.invoice.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, company: true } },
      quotation: { select: { orderId: true } },
      items: {
        orderBy: { position: "asc" },
        include: {
          product: { select: { id: true, serialsSince: true } },
          creditItems,
        },
      },
      creditNotes: notesSelect,
    },
  });
  if (!inv) return null;
  if (inv.status === "DRAFT")
    return { error: "This invoice is a draft: change the invoice instead." };
  if (inv.status === "VOID") return { error: "This invoice is void." };

  const orderId = inv.orderId ?? inv.quotation?.orderId ?? null;
  const [sent, out] = await Promise.all([
    orderId
      ? db.deliveryItem.findMany({
          where: {
            delivery: {
              orderId,
              status: { in: ["DISPATCHED", "DELIVERED"] },
            },
          },
          select: { productId: true, name: true, quantity: true },
        })
      : null,
    db.stockSerial.findMany({
      where: {
        productId: {
          in: inv.items.flatMap((i) => (i.product ? [i.product.id] : [])),
        },
        delivery: {
          customerId: inv.customerId,
          status: { in: ["DISPATCHED", "DELIVERED"] },
          ...(orderId ? { orderId } : {}),
        },
      },
      orderBy: { serial: "asc" },
      select: { productId: true, serial: true },
    }),
  ]);

  const gross = inv.total - inv.vatAmount - inv.aitAmount;
  const nets = shareOut(
    inv.items.map((i) => i.lineTotal),
    inv.subtotal - inv.discount,
    TAKA,
  );
  const other = inv.deliveryFee + inv.adjustment;
  const besides = besidesLines(inv.creditNotes);
  return {
    kind: "CUSTOMER",
    id: inv.id,
    number: inv.number,
    day: dayOf(inv.invoiceDate),
    party: {
      id: inv.customer.id,
      name: inv.customer.company || inv.customer.name,
    },
    currency: TAKA,
    vatPercent: inv.vatPercent,
    aitPercent: inv.aitPercent,
    total: inv.total,
    paid: inv.amountPaid,
    left: {
      net: gross - sum(inv.creditNotes, (n) => n.net),
      vat: inv.vatAmount - sum(inv.creditNotes, (n) => n.vatAmount),
      ait: inv.aitAmount - sum(inv.creditNotes, (n) => n.aitAmount),
    },
    extraLeft: Math.max(0, Math.max(0, other) - besides.extra),
    loweredLeft: Math.max(0, Math.max(0, -other) - besides.lowered),
    lines: inv.items.map((i, n) => {
      const delivered = sent
        ? sent
            .filter((d) =>
              i.productId
                ? d.productId === i.productId
                : d.name.trim().toLowerCase() === i.name.trim().toLowerCase(),
            )
            .reduce((m, d) => m + d.quantity, 0)
        : null;
      return {
        id: i.id,
        productId: i.productId,
        name: shownName(i.name, i.brand, i.model),
        unit: i.unit,
        quantity: i.quantity,
        unitsLeft: Math.max(
          0,
          i.quantity - sum(i.creditItems, (c) => c.quantity),
        ),
        amount: nets[n],
        amountLeft: Math.max(0, nets[n] - sum(i.creditItems, (c) => c.amount)),
        taxable: i.taxable,
        serials: Boolean(i.product?.serialsSince),
        pick: out
          .filter((u) => u.productId === i.productId)
          .map((u) => u.serial),
        delivered,
        goods:
          delivered === 0
            ? ("UNBILLED" as const)
            : i.productId
              ? ("BACK" as const)
              : ("NONE" as const),
      };
    }),
  } satisfies CreditSource;
}

async function purchaseSource(id: string, db: Db) {
  const p = await db.purchase.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true } },
      items: {
        orderBy: { position: "asc" },
        include: {
          product: { select: { id: true, serialsSince: true } },
          creditItems,
        },
      },
      creditNotes: notesSelect,
    },
  });
  if (!p) return null;
  if (p.status !== "RECEIVED")
    return {
      error:
        "Mark the goods received first. Until then, change the purchase instead.",
    };
  const shelf = await db.stockSerial.findMany({
    where: {
      AND: [
        onShelf,
        {
          productId: {
            in: p.items.flatMap((i) => (i.product ? [i.product.id] : [])),
          },
          purchaseId: id,
        },
      ],
    },
    orderBy: { serial: "asc" },
    select: { productId: true, serial: true },
  });
  const total = Number(p.total);
  const vat = Number(p.vatAmount);
  const nets = shareOut(
    p.items.map((i) => Number(i.lineTotal)),
    round2(Number(p.subtotal) - Number(p.discount)),
    p.currency,
  );
  const other = round2(Number(p.freight) + Number(p.adjustment));
  const besides = besidesLines(p.creditNotes);
  return {
    kind: "SUPPLIER",
    id: p.id,
    number: p.number,
    day: dayOf(p.receivedDate ?? p.orderDate),
    party: { id: p.supplier.id, name: p.supplier.name },
    currency: p.currency,
    vatPercent: Number(p.vatPercent),
    aitPercent: 0,
    total,
    paid: Number(p.amountPaid),
    left: {
      net: round2(total - vat - sum(p.creditNotes, (n) => n.net)),
      vat: round2(vat - sum(p.creditNotes, (n) => n.vatAmount)),
      ait: 0,
    },
    extraLeft: Math.max(0, round2(Math.max(0, other) - besides.extra)),
    loweredLeft: Math.max(0, round2(Math.max(0, -other) - besides.lowered)),
    lines: p.items.map((i, n) => ({
      id: i.id,
      productId: i.productId,
      name: shownName(i.name, i.brand, i.model),
      unit: i.unit,
      quantity: i.quantity,
      unitsLeft: Math.max(
        0,
        i.quantity - sum(i.creditItems, (c) => c.quantity),
      ),
      amount: nets[n],
      amountLeft: Math.max(
        0,
        round2(nets[n] - sum(i.creditItems, (c) => c.amount)),
      ),
      taxable: true,
      serials: Boolean(i.product?.serialsSince),
      pick: shelf
        .filter((u) => u.productId === i.productId)
        .map((u) => u.serial),
      delivered: null,
      goods: "BACK" as const,
    })),
  } satisfies CreditSource;
}

/* ------------------------------------------------------------ advances */

export type Advance = {
  paymentId: string;
  /** "YYYY-MM-DD" */
  day: string;
  currency: string;
  /** Not applied and not paid back, in the payment's currency and in taka then. */
  left: number;
  leftTaka: number;
};

/** Payments with money left over, oldest first. `without` is a refund being changed. */
export async function advancesOf(
  kind: PartyKind,
  partyId: string,
  without: string | null = null,
  db: Db = prisma,
): Promise<Advance[]> {
  if (!UUID.test(partyId)) return [];
  const refunds = {
    where: without ? { refundId: { not: without } } : {},
    select: { amount: true, amountTaka: true },
  };
  if (kind === "CUSTOMER") {
    const rows = await db.paymentReceived.findMany({
      where: { customerId: partyId },
      orderBy: [{ date: "asc" }, { number: "asc" }],
      select: {
        id: true,
        date: true,
        amount: true,
        allocations: { select: { amount: true } },
        refunds,
      },
    });
    return rows
      .map((p) => {
        const left =
          p.amount -
          sum(p.allocations, (a) => a.amount) -
          sum(p.refunds, (r) => r.amount);
        return {
          paymentId: p.id,
          day: dayOf(p.date),
          currency: TAKA,
          left,
          leftTaka: left,
        };
      })
      .filter((a) => a.left > 0);
  }
  const rows = await db.supplierPayment.findMany({
    where: { supplierId: partyId },
    orderBy: [{ date: "asc" }, { number: "asc" }],
    select: {
      id: true,
      date: true,
      currency: true,
      amount: true,
      amountTaka: true,
      allocations: { select: { amount: true, amountTaka: true } },
      refunds,
    },
  });
  return rows
    .map((p) => ({
      paymentId: p.id,
      day: dayOf(p.date),
      currency: p.currency,
      left: round2(
        Number(p.amount) -
          sum(p.allocations, (a) => a.amount) -
          sum(p.refunds, (r) => r.amount),
      ),
      leftTaka:
        p.amountTaka -
        sum(p.allocations, (a) => a.amountTaka) -
        sum(p.refunds, (r) => r.amountTaka),
    }))
    .filter((a) => a.left > 0);
}
