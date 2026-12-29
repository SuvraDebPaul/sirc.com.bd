// tests/accounts/credits-supplier.test.ts
// A supplier's credit: goods sent back, what we owe them, their refund.

import { payables } from "@/lib/admin/accounts/reports";
import {
  deletePurchase,
  setPurchaseStatus,
} from "@/lib/admin/purchases/purchase-actions";
import { getSupplier } from "@/lib/admin/purchases/suppliers";
import { prisma } from "@/lib/prisma";
import { test } from "../helpers";
import {
  act,
  advancesOf,
  base,
  credit,
  D,
  deleteCreditNote,
  eq,
  has,
  purchase,
  refund,
  sheet,
  stock,
  tag,
} from "./credit-kit";

test(async () => {
  const tx = prisma as any;
  const b0 = await sheet();
  const { product, supplier, account } = await base(tx, "s");
  // 10 at $100 + $100 freight, paid at 120; 11,000 of import costs: 14,300 each
  const P = await purchase(
    tx,
    supplier,
    -30,
    [{ productId: product, quantity: 10, unitPrice: 100 }],
    {
      currency: "USD",
      exchangeRate: 118,
      freight: 100,
      total: 1100,
      amountPaid: 1100,
      paidTaka: 132000,
    },
  );
  const line = (await tx.purchaseItem.findFirst({ where: { purchaseId: P } }))
    .id;
  await tx.expense.create({
    data: {
      number: `${tag}-E`,
      date: D(-29),
      category: "Customs",
      amount: 11000,
      mode: "Cash",
      accountId: account,
      purchaseId: P,
    },
  });
  await tx.supplierPayment.create({
    data: {
      number: `${tag}-PV`,
      supplierId: supplier,
      date: D(-28),
      currency: "USD",
      amount: 1100,
      amountTaka: 132000,
      mode: "T/T",
      accountId: account,
      allocations: {
        create: [{ purchaseId: P, amount: 1100, amountTaka: 132000 }],
      },
    },
  });
  const b1 = await sheet();
  eq("before: balances", b1.difference, b0.difference);
  eq("before: no profit", b1.profit, b0.profit);
  eq("shelf", b1.haveTotal !== undefined, true);
  has(
    "UNBILLED isn't for suppliers",
    await credit("SUPPLIER", P, -10, [[line, 1, 100, "UNBILLED"]]),
    "Pick what happened",
  );
  // 4 go back: $400
  const c1 = await credit("SUPPLIER", P, -10, [[line, 4, 400, "BACK"]], 0, {
    reference: "THEIR-9",
  });
  has("4 back", c1, "ok ");
  const Q = async (id = P) => {
    const p = await tx.purchase.findUnique({ where: { id } });
    return [+p.credited, p.creditClosed, +p.amountPaid, p.paidTaka];
  };
  eq("purchase", await Q(), [400, true, 700, 84000]);
  eq("stock 6", await stock(product), 6);
  eq(
    "advance $400",
    (await advancesOf("SUPPLIER", supplier)).map((a) => [
      a.currency,
      a.left,
      a.leftTaka,
    ]),
    [["USD", 400, 48000]],
  );
  const b2 = await sheet();
  eq("balances after 1", b2.difference, b0.difference);
  eq("no profit or loss", b2.profit, b0.profit);
  has(
    "no taka given",
    await refund("SUPPLIER", supplier, -5, 100, { currency: "USD" }),
    "taka that reached",
  );
  has(
    "wrong currency",
    await refund("SUPPLIER", supplier, -5, 100),
    "no advance",
  );
  // $150 at 110, then $250 at 118: 48,000 was paid, 46,000 comes back
  has(
    "part refund",
    await refund("SUPPLIER", supplier, -5, 150, {
      currency: "USD",
      amountTaka: 16500,
      accountId: account,
    }),
    "ok ",
  );
  const b3 = await sheet();
  eq("balances after part", b3.difference, b0.difference);
  eq("exchange loss 1,500", b3.profit - b2.profit, -1500);
  has(
    "the rest",
    await refund("SUPPLIER", supplier, -4, 250, {
      currency: "USD",
      amountTaka: 29500,
      accountId: account,
    }),
    "ok ",
  );
  const b4 = await sheet();
  eq("balances after refund", b4.difference, b0.difference);
  eq("loss 2,000", b4.profit - b2.profit, -2000);
  eq("no advance left", await advancesOf("SUPPLIER", supplier), []);
  has(
    "can't cancel",
    await act(setPurchaseStatus(P, "ORDERED")),
    "credit note",
  );
  has("can't delete", await act(deletePurchase(P)), "credit note");
  // The other 6 and the freight go back too: the import costs are lost
  const c2 = await credit("SUPPLIER", P, -3, [[line, 6, 600, "BACK"]], 100);
  has("all back", c2, "ok ");
  eq("purchase empty", await Q(), [1100, true, 0, 0]);
  eq("stock 0", await stock(product), 0);
  const b5 = await sheet();
  eq("balances after all back", b5.difference, b0.difference);
  eq("import costs lost", b5.profit - b4.profit, -11000);

  // Unpaid taka purchase, 5 at 1,000 + 10% VAT; 1,000 off the price
  const T = await purchase(
    tx,
    supplier,
    -20,
    [{ productId: product, quantity: 5, unitPrice: 1000 }],
    {
      vatPercent: 10,
      vatAmount: 500,
      total: 5500,
      billNumber: "B1",
      billDate: D(-20),
      dueDate: D(-1),
    },
  );
  const tl = (await tx.purchaseItem.findFirst({ where: { purchaseId: T } })).id;
  has(
    "price credit",
    await credit("SUPPLIER", T, -2, [[tl, 0, 1000, "NONE"]]),
    "ok ",
  );
  eq("credited 1,100", await Q(T), [1100, false, 0, 0]);
  const b6 = await sheet();
  eq("balances after price credit", b6.difference, b0.difference);
  eq("no profit yet", b6.profit, b5.profit);
  eq(
    "owed 4,400",
    (await payables()).items
      .filter((i: any) => i.partyId === supplier)
      .map((i: any) => i.balance),
    [4400],
  );
  const s: any = await getSupplier(supplier);
  eq("supplier page", s.balances, [
    { currency: "BDT", owed: 4400, advance: 0 },
    { currency: "USD", owed: 0, advance: 700 },
  ]);
  has("delete a return", await act(deleteCreditNote(c2.slice(3))), "ok");
  eq("credited 400 again", (await Q())[0], 400);
});
