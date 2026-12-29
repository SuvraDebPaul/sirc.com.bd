// tests/after-sales/repairs.test.ts
// A repair from receiving the equipment to the challan, the certificate, the invoice and payment.
import { balanceSheetAt } from "@/lib/admin/accounts/money";
import * as R from "@/lib/admin/after-sales/repair-actions";
import { getRepair } from "@/lib/admin/after-sales/repairs";
import {
  deliveryWarranties,
  getWarrantyFigures,
  warrantyValues,
} from "@/lib/admin/after-sales/warranties";
import { saveWarranty } from "@/lib/admin/after-sales/warranty-actions";
import { getCustomer } from "@/lib/admin/sales/customers";
import { getDealFlow } from "@/lib/admin/sales/deal-flow";
import {
  deliveryFormValues,
  getDeliveryFigures,
  listDeliveries,
  newDeliveryValues,
  returnDeliveryValues,
} from "@/lib/admin/sales/deliveries";
import * as D from "@/lib/admin/sales/delivery-actions";
import * as I from "@/lib/admin/sales/invoice-actions";
import { newInvoiceValues } from "@/lib/admin/sales/invoices";
import * as P from "@/lib/admin/sales/payment-actions";
import * as Q from "@/lib/admin/sales/quotation-actions";
import { newQuotationValues } from "@/lib/admin/sales/quotations";
import { who } from "@/lib/auth/session";
import { loadDeliveryDoc } from "@/lib/deliveries/document";
import { prisma } from "@/lib/prisma";
import { loadRepairDoc } from "@/lib/repairs/document";
import { challanFrom, repairStage } from "@/lib/repairs/repairs";
import {
  daysAgo as ago,
  form as fd,
  payload as pay,
  check as t,
  test,
  today,
} from "../helpers";

const go = async (p: Promise<any>): Promise<{ url?: string; r?: any }> => {
  try {
    return { r: await p };
  } catch (e) {
    const m = /^REDIRECT (.*)/.exec((e as Error).message);
    if (m) return { url: m[1] };
    throw e;
  }
};
const id = (g: { url?: string }) => g.url?.match(/([0-9a-f-]{36})/)?.[1] ?? "";
const item = (o = {}) => ({
  productName: "Digital multimeter",
  brand: "Fluke",
  model: "87V",
  serial: "",
  problem: "No display",
  accessories: "Test leads\nCase",
  condition: "",
  ...o,
});
let phone = 1712340000;
const take = async (items: any[], o = {}) => {
  const g = await go(
    R.saveRepair(
      {},
      pay({
        id: null,
        customerId: null,
        name: "Rahim Uddin",
        company: "Test Mills Ltd",
        phone: `0${phone++}`,
        address: "Plot 5, Gazipur",
        receivedOn: ago(5),
        broughtBy: "",
        promisedOn: "",
        items,
        findings: null,
        workDone: null,
        partsReplaced: null,
        ...o,
      }),
    ),
  );
  const j = await prisma.repairJob.findUniqueOrThrow({ where: { id: id(g) } });
  return (
    await prisma.repairJob.findMany({
      where: { visitId: j.visitId },
      orderBy: { number: "asc" },
    })
  ).map((x) => x.id);
};
const chk = (i: string, next: string) =>
  R.checkRepair(
    {},
    fd({
      id: i,
      findings: "Burnt supply",
      engineerId: who.id,
      promisedOn: "",
      next,
    }),
  );
const fin = (i: string, outcome = "REPAIRED", on = ago(1)) =>
  R.finishRepair(
    {},
    fd({
      id: i,
      outcome,
      workDone: "Replaced supply",
      partsReplaced: "",
      finishedOn: on,
    }),
  );
const stage = async (i: string) =>
  repairStage(
    await prisma.repairJob.findUniqueOrThrow({
      where: { id: i },
      include: { quotation: true },
    }),
  );
const line = (l: any, o = {}) => ({ ...l, unitPrice: 2500, ...o });
const quote = async (job: string, edit = (l: any[]) => l) => {
  const x: any = await newQuotationValues({ repair: job });
  const g = await go(
    Q.saveQuotation(
      {},
      pay({
        id: null,
        quoteRequestId: null,
        repairIds: x.repairs?.map((r: any) => r.id) ?? [],
        customerId: x.customer?.id ?? null,
        name: x.name,
        company: x.company,
        phone: x.phone,
        email: "",
        address: x.address,
        attention: x.attention,
        subject: x.subject,
        reference: "",
        quoteDate: x.quoteDate,
        validUntil: x.validUntil,
        deliveryTime: "",
        warranty: "",
        paymentTerms: "",
        lines: edit(x.lines.map((l: any) => line(l))),
        discount: 0,
        discountPercent: null,
        deliveryFee: 0,
        adjustment: 0,
        adjustmentLabel: "",
        vatPercent: 0,
        aitPercent: 0,
        notes: "",
        terms: "",
        signedById: who.id,
      }),
    ),
  );
  if (!g.url) throw Error(`quote ${JSON.stringify(g.r)}`);
  return id(g);
};
const setQ = (i: string, status: any) =>
  prisma.quotation.update({
    where: { id: i },
    data: { status, sentAt: new Date() },
  });
const order = async (q: string) => {
  const g = await go(
    Q.convertQuotationToOrder(
      {},
      fd({
        id: q,
        district: "Dhaka",
        zone: "rest-of-country",
        area: "",
        address: "Plot 5, Gazipur road",
      }),
    ),
  );
  if (!g.url) throw Error(`order ${JSON.stringify(g.r)}`);
  return id(g);
};
const chal = (v: any, o: any = {}, dispatch = false) =>
  go(
    D.saveDelivery(
      {},
      pay({
        id: v.id,
        orderId: v.orderId,
        date: v.date,
        name: v.name,
        company: v.company,
        phone: v.phone,
        address: v.address,
        method: v.method,
        trackingRef: "",
        notes: "",
        accessories: "",
        lines: v.lines.map((l: any) => ({
          lineId: l.lineId,
          quantity: l.quantity,
          inTheBox: l.inTheBox,
          serials: l.serials,
        })),
        dispatch,
        ...o,
      }),
    ),
  );
const done = (i: string, on = today, by = "Karim") =>
  D.markDelivered({}, fd({ id: i, receivedBy: by, deliveredOn: on }));

test(async () => {
  who.id = (
    await prisma.staff.create({
      data: {
        name: "Test Staff",
        email: "t@example.test",
        passwordHash: "x",
        role: "STAFF",
      } as any,
    })
  ).id;
  // ---------- the full paid chain, two pieces
  const [a, b] = await take([
    item({ serial: "SN-1" }),
    item({ serial: "SN-2", productName: "Clamp meter", model: "376" }),
  ]);
  await chk(a, "QUOTE");
  await chk(b, "QUOTE");
  const q = await quote(a, (l) => [
    ...l,
    line({
      ...l[0],
      name: "Inspection charge",
      details: "",
      brand: "",
      model: "",
    }),
  ]);
  await setQ(q, "SENT");
  const o = await order(q);
  t("order makes it accepted, to repair", (await stage(a)) === "REPAIR");
  t(
    "in repair: not waiting for a challan",
    !(await getDeliveryFigures()).waiting.some((x) => x.id === o),
  );
  t(
    "in repair: no challan offered yet",
    challanFrom((await getRepair(a)) as any) === null,
  );
  await fin(a);
  let r = await getRepair(a);
  t(
    "goes by order",
    challanFrom(r as any) === "ORDER" && r?.quotation?.order?.id === o,
  );
  t(
    "one ready: waiting for a challan",
    (await getDeliveryFigures()).waiting.some((x) => x.id === o),
  );
  let v: any = await newDeliveryValues(o);
  t(
    "lines know their jobs",
    v.lines.map((l: any) => l.repairs.length).join() === "1,1,0" ||
      v.lines.filter((l: any) => l.repairs.length === 1).length === 2,
    v.lines,
  );
  const la = v.lines.find((l: any) => l.serials === "SN-1"),
    lb = v.lines.find((l: any) => /Clamp/.test(l.name)),
    lc = v.lines.find((l: any) => /Inspection/.test(l.name));
  t(
    "serial and what came with it filled in",
    la?.quantity === 1 && la.inTheBox === "Test leads\nCase",
    la,
  );
  t(
    "unfinished one stays",
    lb?.quantity === 0 && lb.unfinished.length === 1,
    lb,
  );
  t("other lines go", lc?.quantity === 1 && !lc.serials);
  let g = await chal({
    ...v,
    lines: v.lines.map((l: any) => ({ ...l, quantity: 1 })),
  });
  t(
    "unfinished refused",
    /isn't finished/.test(g.r?.fieldErrors?.lines ?? ""),
    g.r,
  );
  g = await chal(v);
  const d1 = id(g);
  t("challan saved", d1, g);
  r = await getRepair(a);
  t(
    "job knows its challan",
    r?.challan?.id === d1 && r.challan.status === "DRAFT",
  );
  t(
    "return without the challan refused",
    /DC-/.test(
      (
        await R.returnRepair(
          {},
          fd({ id: a, returnedOn: today, returnedTo: "Karim" }),
        )
      ).error ?? "",
    ),
  );
  t(
    "undo refused while on it",
    /Cancel that/.test((await R.undoRepairStep(a)).error ?? ""),
  );
  let e: any = await deliveryFormValues(d1);
  t(
    "edit shows it",
    e.lines.find((l: any) => l.repairs[0] && l.serials === "SN-1")?.quantity ===
      1 && e.lines.find((l: any) => /Clamp/.test(l.name)).quantity === 0,
    e.lines,
  );
  g = await chal(e, {}, true);
  t(
    "edit keeps the link",
    (await getRepair(a))?.challan?.status === "DISPATCHED",
    g,
  );
  const doc: any = await loadDeliveryDoc(d1);
  t(
    "paper names the job",
    doc.items.flatMap((i: any) => i.repairs).length === 1 && doc.orderNumber,
  );
  t("no product warranty asked", (await deliveryWarranties(d1)) === null);
  t(
    "delivered before finished refused",
    /was finished/.test((await done(d1, ago(3))).error ?? ""),
  );
  t(
    "that changed nothing",
    (await loadDeliveryDoc(d1))?.status === "DISPATCHED" &&
      (await stage(a)) === "READY",
  );
  const two = await Promise.all([done(d1), done(d1)]);
  t(
    "delivered once when pressed twice",
    two.filter((x) => x.ok).length === 1,
    two,
  );
  r = await getRepair(a);
  t(
    "job returned with it",
    r?.stage === "RETURNED" &&
      r.returnedTo === "Karim" &&
      r.returnedOn === today,
  );
  t("other stays", (await stage(b)) === "REPAIR");
  await fin(b);
  v = await newDeliveryValues(o);
  t(
    "second challan: only the rest",
    v.lines.filter((l: any) => l.quantity).length === 1 &&
      v.lines.find((l: any) => l.quantity).serials === "SN-2",
    v.lines,
  );
  g = await chal(v);
  const d2 = id(g);
  t(
    "cancel frees the job",
    (await D.cancelDelivery(d2)).ok &&
      (await getRepair(b))?.challan === null &&
      (await stage(b)) === "READY",
  );
  t("first one untouched", (await getRepair(a))?.challan?.id === d1);
  g = await chal((await newDeliveryValues(o)) as any);
  await done(id(g));
  t(
    "all back: order delivered",
    (await prisma.order.findUnique({ where: { id: o } }))?.status ===
      "DELIVERED" && (await stage(b)) === "RETURNED",
  );
  t("nothing left", (await newDeliveryValues(o)) === "nothing-left");
  const wv: any = await warrantyValues({ repair: a });
  {
    const { challan, number, kind, ...x } = wv;
    g = await go(saveWarranty({}, pay(x)));
  }
  t("warranty", id(g), g);
  const iv: any = await newInvoiceValues({ order: o });
  g = await go(
    I.saveInvoice(
      {},
      pay({
        id: null,
        quotationId: iv.invoice.quotationId,
        orderId: iv.invoice.orderId,
        orderNumber: iv.invoice.orderNumber,
        invoiceDate: iv.invoice.invoiceDate,
        termDays: iv.invoice.termDays,
        dueDate: iv.invoice.dueDate,
        customerId: iv.customer.id,
        name: iv.name,
        company: iv.company,
        phone: iv.phone,
        email: "",
        address: iv.address,
        attention: iv.attention,
        subject: iv.subject,
        lines: iv.lines,
        discount: 0,
        discountPercent: null,
        deliveryFee: 0,
        adjustment: 0,
        adjustmentLabel: "",
        vatPercent: 0,
        aitPercent: 0,
        notes: "",
        terms: "",
        signedById: who.id,
      }),
    ),
  );
  const inv = id(g);
  t("invoice from the order", inv, g.r);
  t(
    "invoice shows on the job, draft",
    (await getRepair(a))?.invoices[0]?.status === "DRAFT",
  );
  await I.markInvoiceSent(inv);
  r = await getRepair(b);
  t(
    "7,500 to receive, on both jobs",
    r?.invoices.length === 1 && r.invoices[0].total === 7500,
  );
  g = await go(
    P.savePayment(
      {},
      pay({
        id: null,
        customerId: iv.customer.id,
        date: today,
        amount: 7500,
        bankCharges: 0,
        taxDeducted: 0,
        mode: "Cash",
        accountId: null,
        reference: "",
        notes: "",
        poId: null,
        allocations: [{ invoiceId: inv, amount: 7500 }],
      }),
    ),
  );
  t("payment", g.url, g);
  r = await getRepair(a);
  t(
    "paid, receipt on the job",
    r?.invoices[0].status === "PAID" && r.invoices[0].allocations.length === 1,
  );
  t(
    "deal progress all done",
    (await getDealFlow({ order: o }))?.steps
      .filter((s) => ["delivery", "invoice", "payment"].includes(s.key))
      .every((s) => s.state === "done"),
  );
  // ---------- free, beyond repair and declined, no order
  const [f1, f2, f3] = await take([
    item({ serial: "F-1" }),
    item({ serial: "F-2" }),
    item({ serial: "F-3", accessories: "" }),
  ]);
  await chk(f1, "FREE");
  t("not ready: no return challan", (await returnDeliveryValues(f1)) === null);
  await fin(f1);
  await chk(f2, "NO");
  v = await returnDeliveryValues(f1);
  t(
    "one challan for both ready",
    v?.lines.length === 2 &&
      v.lines[0].serials === "F-1" &&
      v.lines[0].inTheBox.includes("Case") &&
      v.orderId === null &&
      v.address === "Plot 5, Gazipur",
    v,
  );
  await chk(f3, "QUOTE");
  const q3 = await quote(f3);
  await setQ(q3, "DECLINED");
  v = await returnDeliveryValues(f1);
  t("declined one joins", v.lines.length === 3);
  const rd: any = await loadRepairDoc(f3);
  t(
    "report ready for a declined one",
    rd.job.outcome === "NOT_REPAIRED" && rd.job.workDone,
  );
  const pair = await Promise.all([chal(v), chal(v)]);
  t(
    "made once when pressed twice",
    pair.filter((x) => x.url).length === 1,
    pair,
  );
  const d3 = id(pair.find((x) => x.url) ?? {});
  t(
    "all three on it",
    (await prisma.repairJob.count({
      where: { deliveryItem: { deliveryId: d3 } },
    })) === 3,
  );
  t("no second one offered", (await returnDeliveryValues(f2)) === null);
  e = await deliveryFormValues(d3);
  t(
    "edit has all",
    e.lines.length === 3 && e.lines.every((l: any) => l.quantity === 1),
  );
  e.lines[1].quantity = 0;
  g = await chal(e);
  t(
    "one taken off",
    (await getRepair(f2))?.challan === null &&
      (await getRepair(f1))?.challan?.id === d3,
    g,
  );
  e = await deliveryFormValues(d3);
  t(
    "it can be put back",
    e.lines.length === 3 &&
      e.lines[1].quantity === 0 &&
      e.lines[1].serials === "F-2",
  );
  t(
    "list, search by job, customer page",
    (await listDeliveries({})).rows.some(
      (x) => x.id === d3 && !x.toInvoice && x.repairs.length === 2,
    ) &&
      (await listDeliveries({ q: (await getRepair(f1))?.number })).total ===
        1 &&
      ((await getCustomer((await getRepair(f1))?.customerId as string)) as any)
        .deliveries.length === 1,
  );
  t(
    "no deal progress without an order",
    (await getDealFlow({ delivery: d3 })) === null,
  );
  t("dispatch", (await D.dispatchDelivery(d3)).ok);
  t("delivered without a name", (await done(d3, today, "")).ok);
  const f3j = await getRepair(f3);
  t(
    "declined returned with a reason",
    f3j?.stage === "RETURNED" &&
      f3j.outcome === "NOT_REPAIRED" &&
      f3j.returnedTo === "Rahim Uddin" &&
      f3j.finishedOn === today,
  );
  t("one left behind stays", (await stage(f2)) === "READY");
  t(
    "undo declined return",
    (await R.undoRepairStep(f3)).ok && (await stage(f3)) === "DECLINED",
  );
  t(
    "then by hand, challan is delivered",
    (
      await R.returnRepair(
        {},
        fd({ id: f3, returnedOn: today, returnedTo: "Karim" }),
      )
    ).ok,
  );
  g = await chal({ ...v, lines: [v.lines[1]].map((l: any) => ({ ...l })) });
  t("another visit's save by its own job", g.url, g.r);
  // ---------- agreed by phone: price later
  const [p1] = await take([item({ serial: "P-1" })]);
  await chk(p1, "GO");
  await fin(p1);
  t(
    "phone: price first",
    challanFrom((await getRepair(p1)) as any) === "PRICE" &&
      (await returnDeliveryValues(p1)) === null,
  );
  const q4 = await quote(p1);
  r = await getRepair(p1);
  t(
    "quotation joined, still ready",
    r?.quotation?.id === q4 && r.stage === "READY",
  );
  t(
    "undo finish keeps the go-ahead",
    (await R.undoRepairStep(p1)).ok && (await stage(p1)) === "REPAIR",
  );
  await fin(p1);
  await setQ(q4, "SENT");
  const o4 = await order(q4);
  g = await chal((await newDeliveryValues(o4)) as any, {}, true);
  await done(id(g));
  t("phone: returned by challan", (await stage(p1)) === "RETURNED");
  // ---------- staff merged two pieces on one line
  const [m1, m2] = await take([
    item({ serial: "M-1" }),
    item({ serial: "M-2" }),
  ]);
  await chk(m1, "QUOTE");
  await chk(m2, "QUOTE");
  const q5 = await quote(m1, (l) => [
    { ...l[0], name: "Repair work", details: "Both meters", quantity: 2 },
  ]);
  await setQ(q5, "SENT");
  const o5 = await order(q5);
  await fin(m1);
  await fin(m2);
  v = await newDeliveryValues(o5);
  t(
    "one line, two serials",
    v.lines.length === 1 &&
      v.lines[0].quantity === 2 &&
      v.lines[0].serials === "M-1\nM-2",
    v.lines,
  );
  v.lines[0].quantity = 1;
  v.lines[0].serials = "m-2";
  g = await chal(v);
  t(
    "the piece whose serial was typed",
    (await getRepair(m2))?.challan?.id === id(g) &&
      (await getRepair(m1))?.challan === null,
  );
  // ---------- order cancelled, then back unrepaired
  const [c1] = await take([item({ serial: "C-1" })]);
  await chk(c1, "QUOTE");
  const q6 = await quote(c1);
  await setQ(q6, "SENT");
  const o6 = await order(q6);
  await fin(c1, "NOT_REPAIRED");
  await prisma.order.update({
    where: { id: o6 },
    data: { status: "CANCELLED" },
  });
  v = await returnDeliveryValues(c1);
  t(
    "cancelled order: own challan",
    v?.lines.length === 1 &&
      challanFrom((await getRepair(c1)) as any) === "JOB",
  );
  // ---------- ordinary product order as before
  const cust = (await prisma.repairJob.findUniqueOrThrow({ where: { id: c1 } }))
    .customerId;
  const oo = await prisma.order.create({
    data: {
      number: "SO-T-1",
      status: "CONFIRMED",
      customerId: cust,
      name: "X Y",
      phone: "01712345678",
      address: "Somewhere 5",
      district: "Dhaka",
      deliveryZone: "rest-of-country",
      subtotal: 100,
      deliveryFee: 0,
      total: 100,
      items: {
        create: [
          { productName: "Meter", unitPrice: 50, quantity: 2, lineTotal: 100 },
        ],
      },
    },
  });
  v = await newDeliveryValues(oo.id);
  t(
    "ordinary order unchanged",
    v.lines[0].quantity === 2 &&
      v.lines[0].serials === "" &&
      !v.lines[0].repairs.length,
  );
  v.lines[0].serials = "Z1\nZ2";
  g = await chal(v, {}, true);
  const d7 = id(g);
  t(
    "ordinary challan warranty still offered",
    (await deliveryWarranties(d7))?.lines[0].serials.length === 2,
  );
  t(
    "ordinary delivered",
    (await done(d7)).ok &&
      (await prisma.order.findUnique({ where: { id: oo.id } }))?.status ===
        "DELIVERED",
  );
  await getWarrantyFigures();
  who.role = "ADMIN";
  t("balance sheet still works", await balanceSheetAt(today));
  t(
    "job on a challan stays",
    /stays on record/.test((await go(R.deleteRepair(f1))).r?.error ?? ""),
  );
  g = await go(D.deleteDelivery(d3));
  t(
    "challan deleted, back to the list",
    g.url === "/admin/deliveries" &&
      (await getRepair(f1))?.stage === "RETURNED" &&
      (await getRepair(f1))?.challan === null,
    g,
  );
  const show = [];
  for (const i of [a, f2, p1, c1, m1, m2, f3])
    show.push({ r: await getRepair(i), doc: await loadRepairDoc(i) });
  const [n1] = await take([item({ serial: "N-1" })]);
  await chk(n1, "GO");
  await fin(n1);
  const [n2] = await take([
    item({ serial: "N-2" }),
    item({ serial: "N-3", productName: "Clamp meter" }),
  ]).then(async (x) => {
    for (const i of x) {
      await chk(i, "FREE");
      await fin(i);
    }
    return x;
  });
  for (const i of [n1, n2])
    show.push({ r: await getRepair(i), doc: await loadRepairDoc(i) });
});
