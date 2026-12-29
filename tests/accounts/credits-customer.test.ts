// tests/accounts/credits-customer.test.ts
// A credit note to a customer: goods back, a price lowered, the money returned.

import { customerAdvance } from "@/lib/admin/sales/billing";
import { prisma } from "@/lib/prisma";
import { test } from "../helpers";

const customerBalance = async (id: string) => ({
  outstanding: 0,
  unusedCredit: (await customerAdvance(id)) as number,
});

import { dealProfit } from "@/lib/admin/purchases/purchase-costs";
import { deleteInvoice, voidInvoice } from "@/lib/admin/sales/invoice-actions";

import { creditNotePrintDoc } from "@/lib/returns/document";
import {
  act,
  base,
  credit,
  D,
  deleteCreditNote,
  deleteRefund,
  eq,
  has,
  purchase,
  refund,
  sheet,
  stock,
  tag,
  u,
  who,
} from "./credit-kit";

test(async () => {
  const tx = prisma as any;
  const b0 = await sheet();
  const { product, customer, supplier, account } = await base(tx, "c");
  // 10 bought at 1,000 with 1,000 of import costs: 1,100 each
  const P = await purchase(tx, supplier, -30, [
    { productId: product, quantity: 10, unitPrice: 1000 },
  ]);
  await tx.expense.create({
    data: {
      number: `${tag}-E`,
      date: D(-29),
      category: "Customs",
      amount: 1000,
      mode: "Cash",
      accountId: account,
      purchaseId: P,
    },
  });
  const order = u(),
    oi = u(),
    inv = u(),
    il = u(),
    dl = u(),
    pm = u();
  await tx.order.create({
    data: {
      id: order,
      number: `${tag}-SO`,
      status: "DELIVERED",
      name: "R",
      phone: "+8801711111111",
      address: "x",
      district: "Dhaka",
      deliveryZone: "dhaka-city",
      subtotal: 8000,
      discount: 800,
      deliveryFee: 500,
      vatAmount: 1080,
      adjustment: -80,
      total: 8700,
      customerId: customer,
      items: {
        create: [
          {
            id: oi,
            productId: product,
            productName: "Item",
            unitPrice: 2000,
            quantity: 4,
            lineTotal: 8000,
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
      date: D(-20),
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
            quantity: 4,
          },
        ],
      },
    },
  });
  await tx.invoice.create({
    data: {
      id: inv,
      number: `${tag}-INV`,
      status: "PAID",
      customerId: customer,
      orderId: order,
      name: "R",
      company: "Mills",
      phone: "+8801711111111",
      invoiceDate: D(-20),
      dueDate: D(-20),
      subtotal: 8000,
      discount: 800,
      deliveryFee: 500,
      adjustment: -80,
      vatPercent: 15,
      vatAmount: 1080,
      total: 8700,
      amountPaid: 8700,
      publicToken: u(),
      items: {
        create: [
          {
            id: il,
            productId: product,
            position: 0,
            name: "Item",
            quantity: 4,
            unitPrice: 2000,
            lineTotal: 8000,
          },
        ],
      },
    },
  });
  await tx.paymentReceived.create({
    data: {
      id: pm,
      number: `${tag}-MR`,
      customerId: customer,
      date: D(-10),
      amount: 8700,
      mode: "Cash",
      accountId: account,
      allocations: { create: [{ invoiceId: inv, amount: 8700 }] },
    },
  });
  const b1 = await sheet();
  eq("before: still balances", b1.difference, b0.difference);
  eq("before: profit 7,620 − 4,400", b1.profit - b0.profit, 3220);

  has(
    "too many units",
    await credit("CUSTOMER", inv, -5, [[il, 5, 1000, "BACK"]]),
    "only 4 left",
  );
  has(
    "too much money",
    await credit("CUSTOMER", inv, -5, [[il, 1, 7201, "BACK"]]),
    "left to credit",
  );
  has(
    "before the invoice",
    await credit("CUSTOMER", inv, -21, [[il, 1, 1800, "BACK"]]),
    "Can't be before",
  );
  has(
    "tomorrow",
    await credit("CUSTOMER", inv, 1, [[il, 1, 1800, "BACK"]]),
    "future",
  );
  has(
    "nothing",
    await credit("CUSTOMER", inv, -5, []),
    "Enter what's being credited",
  );
  has(
    "no reason",
    await credit("CUSTOMER", inv, -5, [[il, 1, 1800, "BACK"]], 0, {
      reason: "",
    }),
    "Say why",
  );
  has(
    "nothing to refund yet",
    await refund("CUSTOMER", customer, -4, 100),
    "no advance",
  );

  // One comes back: 1,800 + 270 VAT
  const c1 = await credit("CUSTOMER", inv, -5, [[il, 1, 1800, "BACK"]]);
  has("first credit", c1, "ok ");
  const I = () =>
    tx.invoice.findUnique({
      where: { id: inv },
      select: { status: true, credited: true, amountPaid: true },
    });
  eq("invoice after 1", await I(), {
    status: "PAID",
    credited: 2070,
    amountPaid: 6630,
  });
  eq("stock 6 → 7", await stock(product), 7);
  eq("advance", await customerBalance(customer), {
    outstanding: 0,
    unusedCredit: 2070,
  });
  const b2 = await sheet();
  eq("balances after 1", b2.difference, b0.difference);
  eq("profit −700", b2.profit - b1.profit, -700);
  const p1: any = await dealProfit(order);
  eq(
    "deal",
    [p1.revenue, p1.goods, p1.credited, p1.profit],
    [5820, 3300, 1800, 2520],
  );
  const doc: any = await creditNotePrintDoc(c1.slice(3));
  eq(
    "printed",
    [
      doc.kind,
      doc.total,
      doc.vatAmount,
      doc.items[0].quantity,
      doc.items[0].unitPrice,
      doc.subtotal,
    ],
    ["Credit Note", 2070, 270, 1, 1800, 1800],
  );

  has(
    "refund too early",
    await refund("CUSTOMER", customer, -11, 100),
    "no advance",
  );
  has("refund too much", await refund("CUSTOMER", customer, -4, 2071), "Only");
  who.role = "STAFF";
  const r1 = await refund("CUSTOMER", customer, -4, 2070, {
    accountId: account,
  });
  has("refund by staff", r1, "ok ");
  has(
    "staff can't delete a refund",
    await act(deleteRefund(r1.slice(3))),
    "NOT ADMIN",
  );
  has(
    "staff can't delete a credit note",
    await act(deleteCreditNote(c1.slice(3))),
    "NOT ADMIN",
  );
  who.role = "ADMIN";
  const b3 = await sheet();
  eq("balances after refund", b3.difference, b0.difference);
  eq("refund isn't a loss", b3.profit, b2.profit);
  eq("worth same", b3.worth, b2.worth);
  eq("no credit left", await customerBalance(customer), {
    outstanding: 0,
    unusedCredit: 0,
  });
  has(
    "edit it down",
    await refund("CUSTOMER", customer, -4, 2000, {
      id: r1.slice(3),
      accountId: account,
    }),
    "ok ",
  );
  eq("70 left", (await customerBalance(customer)).unusedCredit, 70);
  has(
    "and back up",
    await refund("CUSTOMER", customer, -4, 2070, {
      id: r1.slice(3),
      accountId: account,
    }),
    "ok ",
  );

  // Price correction: 500 + 75
  const c2 = await credit("CUSTOMER", inv, -3, [[il, 0, 500, "NONE"]]);
  has("price credit", c2, "ok ");
  eq("invoice after 2", await I(), {
    status: "PAID",
    credited: 2645,
    amountPaid: 6055,
  });
  const b4 = await sheet();
  eq("balances after 2", b4.difference, b0.difference);
  eq("profit −500", b4.profit - b3.profit, -500);
  // The rest, to invoice again: 4,900 + 500 delivery − 80 rounding + 735 VAT
  const c3 = await credit(
    "CUSTOMER",
    inv,
    -2,
    [[il, 3, 4900, "UNBILLED"]],
    420,
  );
  has("the rest", c3, "ok ");
  eq("fully credited", await I(), {
    status: "PAID",
    credited: 8700,
    amountPaid: 0,
  });
  const n3 = await tx.creditNote.findUnique({ where: { id: c3.slice(3) } });
  eq("third note", [+n3.net, +n3.vatAmount, +n3.total], [5320, 735, 6055]);
  const b5 = await sheet();
  eq("balances after 3", b5.difference, b0.difference);
  eq("nothing earned in all", b5.profit - b0.profit, 0);
  eq("3 sent, not invoiced", b5.worth - b0.worth, 0);
  eq("stock unchanged by it", await stock(product), 7);
  has(
    "nothing more to credit",
    await credit("CUSTOMER", inv, -2, [[il, 0, 1, "NONE"]]),
    "left to credit",
  );
  has("can't void", await act(voidInvoice(inv)), "credit note");
  has("can't delete", await act(deleteInvoice(inv)), "credit note");
  has("delete the third", await act(deleteCreditNote(c3.slice(3))), "ok");
  eq("owed again", await I(), {
    status: "SENT",
    credited: 2645,
    amountPaid: 0,
  });
  eq("balances after delete", (await sheet()).difference, b0.difference);
  has("delete the first", await act(deleteCreditNote(c1.slice(3))), "ok");
  eq("stock stays", await stock(product), 7);
  console.log(
    "difference after deleting a goods return:",
    (await sheet()).difference - b0.difference,
  );
  has("delete refund", await act(deleteRefund(r1.slice(3))), "ok");
  eq("money free again", (await customerBalance(customer)).unusedCredit, 8700);
});
