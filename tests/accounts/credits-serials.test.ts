// tests/accounts/credits-serials.test.ts
// Serial numbers, reminders and reports after a credit note.

import { receivables, salesBetween } from "@/lib/admin/accounts/reports";
import {
  creditable,
  getCreditNote,
  listCreditNotes,
} from "@/lib/admin/sales/credit-notes";
import { getCustomer } from "@/lib/admin/sales/customers";
import { getDealFlow } from "@/lib/admin/sales/deal-flow";
import { listInvoices } from "@/lib/admin/sales/invoices";
import {
  getRefund,
  listRefunds,
  refundable,
  refundValues,
} from "@/lib/admin/sales/refunds";
import { getTodo } from "@/lib/admin/todo/todo";
import { prisma } from "@/lib/prisma";
import { groupSales } from "@/lib/reports/figures";
import { test } from "../helpers";
import {
  base,
  credit,
  creditSource,
  D,
  day,
  eq,
  has,
  purchase,
  refund,
  sheet,
  stock,
  tag,
  u,
} from "./credit-kit";

test(async () => {
  const tx = prisma as any;
  const b0 = await sheet();
  const { product, customer, supplier } = await base(tx, "n", D(-40));
  const P = await purchase(tx, supplier, -30, [
    { productId: product, quantity: 4, unitPrice: 500 },
  ]);
  const pl = (await tx.purchaseItem.findFirst({ where: { purchaseId: P } })).id;
  const order = u(),
    oi = u(),
    dl = u(),
    inv = u(),
    a = u(),
    b = u();
  await tx.order.create({
    data: {
      id: order,
      number: `${tag}-SO`,
      status: "CONFIRMED",
      name: "R",
      phone: "+8801711111111",
      address: "x",
      district: "Dhaka",
      deliveryZone: "dhaka-city",
      subtotal: 3000,
      deliveryFee: 0,
      total: 3000,
      customerId: customer,
      items: {
        create: [
          {
            id: oi,
            productId: product,
            productName: "Item",
            unitPrice: 1000,
            quantity: 2,
            lineTotal: 2000,
          },
          {
            productName: "Service",
            unitPrice: 1000,
            quantity: 1,
            lineTotal: 1000,
          },
        ],
      },
    },
  });
  await tx.delivery.create({
    data: {
      id: dl,
      number: `${tag}-DC`,
      status: "DELIVERED",
      orderId: order,
      customerId: customer,
      date: D(-9),
      name: "R",
      phone: "x",
      address: "x",
      items: {
        create: [
          {
            orderItemId: oi,
            productId: product,
            position: 0,
            name: "Item",
            quantity: 1,
            serials: "SN1",
          },
        ],
      },
    },
  });
  await tx.stockSerial.createMany({
    data: ["SN1", "SN2", "SN3", "SN4"].map((serial) => ({
      productId: product,
      serial,
      purchaseId: P,
      deliveryId: serial === "SN1" ? dl : null,
    })),
  });
  await tx.invoice.create({
    data: {
      id: inv,
      number: `${tag}-INV`,
      status: "SENT",
      customerId: customer,
      orderId: order,
      name: "R",
      company: `${tag} Mills`,
      phone: "+8801711111111",
      invoiceDate: D(-9),
      dueDate: D(-2),
      subtotal: 3000,
      total: 3000,
      publicToken: u(),
      items: {
        create: [
          {
            id: a,
            productId: product,
            position: 0,
            name: "Item",
            quantity: 2,
            unitPrice: 1000,
            lineTotal: 2000,
          },
          {
            id: b,
            position: 1,
            name: "Service",
            quantity: 1,
            unitPrice: 1000,
            lineTotal: 1000,
          },
        ],
      },
    },
  });
  const s: any = await creditSource("CUSTOMER", inv);
  eq(
    "form",
    s.lines.map((l: any) => [l.delivered, l.goods, l.serials, l.pick]),
    [
      [1, "BACK", true, ["SN1"]],
      [0, "UNBILLED", false, []],
    ],
  );
  eq("balances first", (await sheet()).difference, b0.difference);
  has(
    "a service can't be stocked",
    await credit("CUSTOMER", inv, -1, [[b, 1, 1000, "BACK"]]),
    "isn't a catalogue product",
  );
  has(
    "a unit still here can't come back",
    await credit("CUSTOMER", inv, -1, [[a, 1, 1000, "BACK", "SN2"]]),
    "SN2",
  );
  const c1 = await credit("CUSTOMER", inv, -1, [
    [a, 1, 1000, "BACK", "sn1"],
    [b, 1, 1000, "UNBILLED"],
  ]);
  has("back with its serial", c1, "ok ");
  eq(
    "SN1 on the shelf",
    (
      await tx.stockSerial.findFirst({
        where: { productId: product, serial: "SN1" },
      })
    ).deliveryId,
    null,
  );
  eq("stock 4", await stock(product), 4);
  eq("balances after", (await sheet()).difference, b0.difference);
  const f: any = await getDealFlow({ invoice: inv });
  const text = JSON.stringify(f);
  eq(
    "steps show the credit note",
    text.includes(`/admin/credit-notes/${c1.slice(3)}`),
    true,
  );
  eq(
    "owed 1,000",
    (await receivables()).items
      .filter((i: any) => i.partyId === customer)
      .map((i: any) => i.balance),
    [1000],
  );
  const t: any = (await getTodo()).groups
    .find((g: any) => g.key === "INVOICE")
    ?.items.find((i: any) => i.id === inv);
  eq("reminder says 1,000", t.amount, "৳1,000");
  const li: any = await listInvoices({ q: `${tag}-INV` } as any);
  eq(
    "list",
    li.rows.map((r: any) => [r.credited, r.total]),
    [[2000, 3000]],
  );
  const cu: any = await getCustomer(customer);
  eq("customer page", cu.purchaseOrders.length, 0);
  const sales = (await salesBetween(day(-9), day(0))).filter(
    (x: any) => x.customerId === customer,
  );
  eq(
    "sales report",
    sales
      .map((x: any) => [x.revenue, x.cost, !!x.creditOf])
      .sort((x: any, y: any) => y[0] - x[0]),
    [
      [3000, 1000, false],
      [-2000, -500, true],
    ],
  );
  const g: any = groupSales(sales as any, () => ({ key: "k", label: "k" }));
  console.log("group", JSON.stringify(g).slice(0, 200));
  const n: any = await getCreditNote(c1.slice(3));
  eq(
    "page",
    [n.total, n.moved, n.items.length, n.source.number],
    [2000, 1, 2, `${tag}-INV`],
  );
  eq(
    "listed by serial",
    (await listCreditNotes({ q: `${tag}-INV` })).rows.map((r) => r.party),
    [`${tag} Mills`],
  );
  eq(
    "still creditable",
    (await creditable("CUSTOMER", `${tag}-INV`)).length,
    1,
  );
  // Send a unit back to the supplier by serial
  has(
    "not one that's sold",
    await credit("SUPPLIER", P, -1, [[pl, 1, 500, "BACK", "SN9"]]),
    "SN9",
  );
  const c2 = await credit("SUPPLIER", P, -1, [[pl, 1, 500, "BACK", "SN3"]]);
  has("SN3 goes back", c2, "ok ");
  eq(
    "SN3 is out",
    !!(
      await tx.stockSerial.findFirst({
        where: { productId: product, serial: "SN3" },
      })
    ).removedById,
    true,
  );
  eq("stock 3", await stock(product), 3);
  eq("balances at the end", (await sheet()).difference, b0.difference);
  // Two advances, oldest first
  const p1 = u(),
    p2 = u();
  await tx.paymentReceived.createMany({
    data: [
      {
        id: p1,
        number: `${tag}-M1`,
        customerId: customer,
        date: D(-8),
        amount: 300,
        mode: "Cash",
      },
      {
        id: p2,
        number: `${tag}-M2`,
        customerId: customer,
        date: D(-7),
        amount: 400,
        mode: "Cash",
      },
    ],
  });
  eq(
    "can be refunded",
    (await refundable()).filter((r) => r.id === customer).map((r) => r.amount),
    [700],
  );
  const r = await refund("CUSTOMER", customer, -1, 500);
  has("refund of 500", r, "ok ");
  const got: any = await getRefund(r.slice(3));
  eq(
    "out of the oldest",
    got.allocations.map((x: any) => [x.number, x.amount]).sort(),
    [
      [`${tag}-M1`, 300],
      [`${tag}-M2`, 200],
    ],
  );
  const v: any = await refundValues({ id: r.slice(3) });
  eq(
    "edit form",
    [v.amount, v.free],
    [500, [{ currency: "BDT", amount: 700, taka: 700 }]],
  );
  eq("listed", (await listRefunds({ q: tag })).rows.length, 1);
  eq("balances with refunds", (await sheet()).difference, b0.difference);
});
