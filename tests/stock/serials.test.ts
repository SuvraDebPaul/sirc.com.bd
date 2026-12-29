// tests/stock/serials.test.ts
// Stock levels and serial numbers, from the purchase to the challan and back.

import { deleteProduct } from "@/lib/admin/catalogue/product-actions";
import {
  deletePurchase,
  setPurchaseStatus,
} from "@/lib/admin/purchases/purchase-actions";
import { dealProfit } from "@/lib/admin/purchases/purchase-costs";
import {
  deliveryFormValues,
  newDeliveryValues,
} from "@/lib/admin/sales/deliveries";
import {
  cancelDelivery,
  dispatchDelivery,
  markDelivered,
  saveDelivery,
} from "@/lib/admin/sales/delivery-actions";
import {
  challanSerials,
  getStockItem,
  listStock,
  productStock,
  purchaseSerials,
} from "@/lib/admin/stock/stock";
import {
  deleteSerial,
  renameSerial,
  saveDeliverySerials,
  savePurchaseSerials,
  saveStockChange,
  saveStockSettings,
} from "@/lib/admin/stock/stock-actions";
import { who } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { stockWarnings } from "@/lib/stock/stock";
import { check, payload as fd, is as ok, said, test, today } from "../helpers";

const has = (what: string, got: unknown, part: string) =>
  check(what, JSON.stringify(got)?.includes(part), got);
const go = (action: Promise<unknown>) => said(action);
test(async () => {
  const tx = prisma as any;
  const cat = await tx.category.findFirstOrThrow({ select: { id: true } });
  const u = `t${Date.now()}`;
  const p = await tx.product.create({
    data: {
      name: "TEST METER X",
      slug: u,
      categoryId: cat.id,
      warrantyMonths: 12,
    },
    select: { id: true, updatedAt: true },
  });
  const sup = await tx.supplier.create({
    data: { name: "TEST SUP" },
    select: { id: true },
  });
  const buy = await tx.purchase.create({
    data: {
      number: `${u}-P`,
      supplierId: sup.id,
      orderDate: new Date(),
      status: "ORDERED",
      subtotal: 300,
      total: 300,
      items: {
        create: [
          {
            position: 0,
            name: "TEST METER X",
            productId: p.id,
            quantity: 3,
            unitPrice: 100,
            lineTotal: 300,
          },
        ],
      },
    },
    select: { id: true },
  });
  const o = await tx.order.create({
    data: {
      number: `${u}-O`,
      status: "CONFIRMED",
      name: "Tester",
      phone: "01700000000",
      address: "Somewhere 12",
      district: "Dhaka",
      deliveryZone: "x",
      subtotal: 2000,
      deliveryFee: 0,
      total: 2000,
      items: {
        create: [
          {
            productId: p.id,
            productName: "TEST METER X",
            unitPrice: 400,
            quantity: 5,
            lineTotal: 2000,
          },
        ],
      },
    },
    select: { id: true, items: { select: { id: true } } },
  });
  ok(
    "settings",
    await saveStockSettings({
      productId: p.id,
      serials: false,
      reorderLevel: 1,
    }),
    { ok: true },
  );
  ok(
    "settings leave updatedAt alone",
    (
      await tx.product.findUniqueOrThrow({ where: { id: p.id } })
    ).updatedAt.toISOString(),
    p.updatedAt.toISOString(),
  );
  has(
    "serials before receiving refused",
    await savePurchaseSerials(
      {},
      fd({
        purchaseId: buy.id,
        products: [{ productId: p.id, serials: "0ZTA1" }],
      }),
    ),
    "received first",
  );
  ok("receive", await setPurchaseStatus(buy.id, "RECEIVED", today), {
    ok: true,
  });
  ok(
    "serials on purchase turn the switch on",
    await savePurchaseSerials(
      {},
      fd({
        purchaseId: buy.id,
        products: [{ productId: p.id, serials: "0zta1\na2" }],
      }),
    ),
    { ok: true },
  );
  ok(
    "purchase rows",
    (await purchaseSerials(buy.id)).map((r) => [
      r.quantity,
      r.followed,
      r.here,
      r.gone,
    ]),
    [[3, true, ["0ZTA1", "A2"], []]],
  );
  let item = await getStockItem(p.id);
  ok("item level", item?.level, {
    onHand: 3,
    promised: 5,
    incoming: 0,
    counted: true,
  });
  has(
    "one unit without serial",
    item?.problems,
    "1 unit in stock without a serial number",
  );
  const nv = await newDeliveryValues(o.id);
  if (!nv || typeof nv === "string") throw new Error("no values");
  ok(
    "new challan sees stock",
    [nv.lines[0].stock?.onHand, nv.lines[0].stock?.units],
    [3, ["0ZTA1", "A2"]],
  );
  const w = stockWarnings(nv.lines);
  has("warns: short and missing", w, "5 going out, but stock shows 3");
  has("warns: serials", w, "5 serial numbers missing");
  const d = await tx.delivery.create({
    data: {
      number: `${u}-D`,
      orderId: o.id,
      date: new Date(),
      name: "Tester",
      phone: "01700000000",
      address: "Somewhere 12",
    },
    select: { id: true },
  });
  const save = (q: number, serials: string, dispatch = false) =>
    go(
      saveDelivery(
        {},
        fd({
          id: d.id,
          orderId: o.id,
          date: today,
          name: "Tester",
          phone: "01700000000",
          address: "Somewhere 12",
          company: "",
          method: "",
          trackingRef: "",
          notes: "",
          accessories: "",
          lines: [
            { lineId: o.items[0].id, quantity: q, inTheBox: "", serials },
          ],
          dispatch,
        }),
      ),
    );
  has("save draft", await save(2, "0ZTA1\nBAD7"), "REDIRECT /admin/deliveries");
  has(
    "unknown serial warned",
    stockWarnings(await challanSerials(d.id)),
    "BAD7 isn't on the stock list",
  );
  ok("dispatch allowed", await dispatchDelivery(d.id), { ok: true });
  ok("stock after dispatch", await productStock(p.id), {
    onHand: 1,
    promised: 3,
    incoming: 0,
    counted: true,
  });
  const ev = await deliveryFormValues(d.id);
  ok(
    "editing: own units count",
    [ev?.lines[0].stock?.onHand, ev?.lines[0].stock?.units],
    [3, ["0ZTA1", "A2"]],
  );
  const f = new FormData();
  f.set("id", d.id);
  f.set("receivedBy", "X");
  f.set("deliveredOn", today);
  ok("delivered", await markDelivered({}, f), { ok: true });
  const line = (await challanSerials(d.id))[0];
  ok(
    "fix serials after delivery",
    await saveDeliverySerials(
      {},
      fd({ deliveryId: d.id, items: [{ id: line.id, serials: "0ZTA1\nA2" }] }),
    ),
    { ok: true },
  );
  has(
    "too many",
    await saveDeliverySerials(
      {},
      fd({
        deliveryId: d.id,
        items: [{ id: line.id, serials: "0ZTA1\nA2\nA3" }],
      }),
    ),
    "more serial numbers than units",
  );
  ok(
    "wrong one forgotten",
    await tx.stockSerial.count({ where: { productId: p.id } }),
    2,
  );
  let l = await listStock({ q: "0zta1" });
  const unit = l.serials.find((x) => x.product.id === p.id);
  ok(
    "serial lookup",
    [
      unit?.serial,
      unit?.state,
      unit?.delivery?.number,
      Boolean(unit?.warrantyUntil),
    ],
    ["0ZTA1", "OUT", `${u}-D`, true],
  );
  l = await listStock({ q: "TEST METER X" });
  ok(
    "list row",
    l.rows
      .filter((r: any) => r.name === "TEST METER X")
      .map((r) => [r.level.onHand, r.low]),
    [[1, true]],
  );
  ok("value for admin", typeof l.value?.taka, "number");
  l = await listStock({ status: "FIX" });
  ok(
    "in Needs fixing",
    l.rows.some((r) => r.id === p.id),
    true,
  );
  who.role = "STAFF";
  ok(
    "no value for staff",
    [(await listStock({})).value, (await getStockItem(p.id))?.cost],
    [null, null],
  );
  let refused = "";
  try {
    await deleteSerial(crypto.randomUUID());
  } catch (e) {
    refused = (e as Error).message;
  }
  ok("staff can't delete serial", refused, "NOT ADMIN");
  who.role = "ADMIN";
  const chg = (
    reason: string,
    units: number | undefined,
    serials = "",
    unitCost: number | null = null,
  ) =>
    saveStockChange(
      {},
      fd({
        productId: p.id,
        reason,
        date: today,
        units,
        unitCost,
        serials,
        notes: "",
      }),
    );
  ok("customer return", await chg("RETURN", 1, "A2"), { ok: true });
  has("refused change", await chg("DAMAGED", 1, "NOPE"), "isn't in stock");
  ok(
    "and nothing kept",
    await tx.stockAdjustment.count({ where: { productId: p.id } }),
    1,
  );
  has("needs a number", await chg("COUNT", undefined), "units");
  ok("count", await chg("COUNT", 4, "A2\nC1\nC2\nC3", 250), { ok: true });
  item = await getStockItem(p.id);
  ok("clean after count", [item?.level.onHand, item?.problems], [4, []]);
  ok(
    "history",
    item?.history.map((h) => h.quantity).sort(),
    [-2, 1, 2, 3].sort(),
  );
  ok("cost: 3 at 100 + 2 at 250", item?.cost?.unit, 160);
  ok("profit uses stock cost", (await dealProfit(o.id))?.goods, 800);
  const c1 = item?.units.find((x) => x.serial === "C1");
  ok("rename", await renameSerial(String(c1?.id), "c1-x"), { ok: true });
  has(
    "rename clash",
    await go(renameSerial(String(c1?.id), "C2")),
    "already recorded",
  );
  has(
    "product with stock can't be deleted",
    await go(deleteProduct(p.id)),
    "stock records",
  );
  const d2 = await tx.delivery.create({
    data: {
      number: `${u}-E`,
      orderId: o.id,
      date: new Date(),
      name: "Tester",
      phone: "01700000000",
      address: "Somewhere 12",
      status: "DISPATCHED",
      items: {
        create: [
          {
            position: 0,
            name: "T",
            productId: p.id,
            orderItemId: o.items[0].id,
            quantity: 1,
          },
        ],
      },
    },
    select: { id: true },
  });
  ok("cancel", await cancelDelivery(d2.id), { ok: true });
  has("delete purchase", await go(deletePurchase(buy.id)), "REDIRECT");
  ok(
    "its delivered unit stays",
    await tx.stockSerial.findFirst({
      where: { productId: p.id, serial: "0ZTA1" },
      select: { purchaseId: true, deliveryId: true },
    }),
    { purchaseId: null, deliveryId: d.id },
  );
});
