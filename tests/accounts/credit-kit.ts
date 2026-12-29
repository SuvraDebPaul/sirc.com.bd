// tests/accounts/credit-kit.ts
// Records and shortcuts the credit note tests share.
import { randomUUID as u } from "node:crypto";
import { balanceSheetAt } from "@/lib/admin/accounts/money";
import {
  deleteCreditNote,
  saveCreditNote,
} from "@/lib/admin/sales/credit-note-actions";
import { advancesOf, creditSource } from "@/lib/admin/sales/credit-source";
import { deleteRefund, saveRefund } from "@/lib/admin/sales/refund-actions";
import { stockLevels } from "@/lib/admin/stock/stock-levels";
import { who } from "@/lib/auth/session";
import { addDays } from "@/lib/dates";
import { is as eq, today } from "../helpers";
export const D = (n: number) => new Date(`${addDays(today, n)}T00:00:00Z`);
export const at = (n: number) => new Date(`${addDays(today, n)}T06:00:00Z`);
export const tag = `T${process.pid}${Date.now() % 100000}`;
let ph = 0;
export const phone = () =>
  `+88019${String((process.pid * 1000 + ph++) % 1e8).padStart(8, "0")}`;
export {
  u,
  saveCreditNote,
  deleteCreditNote,
  saveRefund,
  deleteRefund,
  advancesOf,
  creditSource,
  who,
};
export const day = (n: number) => addDays(today, n);
export const pay = (o: any) => {
  const f = new FormData();
  f.set("payload", JSON.stringify(o));
  return f;
};
/** "ok" with the new id, or the refusal's words. */
export const act = async (p: Promise<any>) => {
  try {
    const r = await p;
    return JSON.stringify(r.fieldErrors ?? r.error ?? r);
  } catch (e: any) {
    const m = /REDIRECT (\S+)/.exec(e.message);
    if (m) return `ok ${(m[1].split("/")[3] ?? "").split("?")[0]}`;
    return `THREW ${e.message.slice(0, 300)}`;
  }
};
export const credit = (
  kind: string,
  sourceId: string,
  d: number,
  lines: any[],
  extra = 0,
  o: any = {},
) =>
  act(
    saveCreditNote(
      {},
      pay({
        kind,
        sourceId,
        date: day(d),
        reason: "Goods returned",
        reference: "",
        notes: "",
        extra,
        lines: lines.map(([id, quantity, amount, goods, serials]) => ({
          id,
          quantity,
          amount,
          goods,
          serials: serials ?? "",
        })),
        ...o,
      }),
    ),
  );
export const refund = (
  kind: string,
  partyId: string,
  d: number,
  amount: number,
  o: any = {},
) =>
  act(
    saveRefund(
      {},
      pay({
        id: null,
        kind,
        partyId,
        date: day(d),
        currency: "BDT",
        amount,
        amountTaka: 0,
        mode: "Cash",
        accountId: null,
        reference: "",
        notes: "",
        ...o,
      }),
    ),
  );
export const sheet = async () => {
  const b: any = await balanceSheetAt(today);
  return b;
};
export const stock = async (id: string) =>
  (await stockLevels([id])).get(id)?.onHand;
export const has = (name: string, got: string, want: string) =>
  eq(name, got.includes(want) ? want : got, want);
export async function base(
  tx: any,
  k: string,
  serialsSince: Date | null = null,
) {
  const cat = await tx.category.findFirst({ select: { id: true } });
  const product = u(),
    customer = u(),
    supplier = u(),
    account = u();
  await tx.product.create({
    data: {
      id: product,
      slug: `${tag}-${k}`.toLowerCase(),
      name: `${tag} ${k}`,
      categoryId: cat.id,
      serialsSince,
    },
  });
  await tx.customer.create({
    data: {
      id: customer,
      phone: phone(),
      name: `${tag} Rahim`,
      company: `${tag} Mills`,
    },
  });
  await tx.supplier.create({ data: { id: supplier, name: `${tag} Supplier` } });
  await tx.moneyAccount.create({
    data: { id: account, name: `${tag} ${k} bank` },
  });
  return { product, customer, supplier, account };
}
export const purchase = async (
  tx: any,
  supplier: string,
  d: number,
  items: any[],
  o: any = {},
) => {
  const id = u();
  const sub = items.reduce((n, i) => n + i.quantity * i.unitPrice, 0);
  await tx.purchase.create({
    data: {
      id,
      number: `${tag}-P${id.slice(0, 6)}`,
      supplierId: supplier,
      status: "RECEIVED",
      orderDate: D(d),
      receivedDate: D(d),
      subtotal: sub,
      total: sub,
      ...o,
      items: {
        create: items.map((i, position) => ({
          id: u(),
          position,
          name: "Item",
          lineTotal: i.quantity * i.unitPrice,
          ...i,
        })),
      },
    },
  });
  return id;
};
export { eq, today };
