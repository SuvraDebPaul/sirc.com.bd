// tests/sales/flow.test.ts
// Both ways to a sale, from the first contact to the last taka:
// lead → quotation → customer's PO → sales order → deliveries → invoice → payments, and
// website order → delivery → invoice → payment.
import { placeOrder } from "@/app/(public)/checkout/actions";
import { acceptQuotation } from "@/app/(public)/quotation/[token]/actions";
import { submitQuote } from "@/app/(public)/request-quote/actions";
import { trackOrder } from "@/app/(public)/track/actions";
import { deliveryAreas } from "@/config/commerce";
import { balanceSheetAt } from "@/lib/admin/accounts/money";
import { getCustomer } from "@/lib/admin/sales/customers";
import { getDealFlow } from "@/lib/admin/sales/deal-flow";
import {
  listDeliveries,
  newDeliveryValues,
} from "@/lib/admin/sales/deliveries";
import {
  deleteDelivery,
  dispatchDelivery,
  markDelivered,
  saveDelivery,
} from "@/lib/admin/sales/delivery-actions";
import {
  deleteInvoice,
  markInvoiceSent,
  saveInvoice,
  voidInvoice,
} from "@/lib/admin/sales/invoice-actions";
import { listInvoices, newInvoiceValues } from "@/lib/admin/sales/invoices";
import { saveLead } from "@/lib/admin/sales/lead-actions";
import { getLead, listLeads } from "@/lib/admin/sales/leads";
import { listOrders } from "@/lib/admin/sales/orders";
import { deletePayment, savePayment } from "@/lib/admin/sales/payment-actions";
import { listPayments, paymentFormValues } from "@/lib/admin/sales/payments";
import {
  convertQuotationToOrder,
  deleteQuotation,
  duplicateQuotation,
  markQuotationSent,
  saveQuotation,
} from "@/lib/admin/sales/quotation-actions";
import {
  listQuotations,
  newQuotationValues,
  quotationValues,
} from "@/lib/admin/sales/quotations";
import { saveStockChange } from "@/lib/admin/stock/stock-actions";
import { who } from "@/lib/auth/session";
import { invoicePrintDoc, loadInvoiceDoc } from "@/lib/invoices/document";
import { loadReceiptDoc } from "@/lib/payments/document";
import { prisma } from "@/lib/prisma";
import { check, form, is, payload, save, test, today } from "../helpers";

type Any = ReturnType<typeof JSON.parse>;

const PO = "TEST/PROC/2026/77";
const phone = "01799000111";

/** What the quotation and invoice editors send for a document they were given. */
const papers = (v: Any, more: object = {}) => ({
  id: v.id ?? null,
  customerId: v.customer?.id ?? null,
  name: v.name,
  company: v.company,
  phone: v.phone,
  email: v.email ?? "",
  address: v.address,
  attention: v.attention ?? "",
  subject: v.subject ?? "",
  lines: v.lines,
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
  ...more,
});

const payment = (more: object) =>
  payload({
    id: null,
    date: today,
    bankCharges: 0,
    taxDeducted: 0,
    mode: "Cash",
    accountId: null,
    reference: "",
    notes: "",
    poId: null,
    allocations: [],
    ...more,
  });

const challan = (v: Any, quantities: number[], dispatch: boolean) =>
  payload({
    ...v,
    trackingRef: "",
    notes: "",
    accessories: "",
    lines: v.lines.map((line: Any, i: number) => ({
      lineId: line.lineId,
      quantity: quantities[i],
      inTheBox: line.inTheBox,
      serials: "",
    })),
    dispatch,
  });

/** What the balance sheet can't explain. Averages are rounded, so a taka or two may move. */
const books = async () => (await balanceSheetAt(today)).difference;
const agree = async (what: string, before: number) => {
  const now = await books();
  check(what, Math.abs(now - before) <= 2, [now, before]);
};

test(async () => {
  const [meter, camera] = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      priceMode: "FIXED",
      price: { gt: 0 },
      stockStatus: "IN_STOCK",
      brandId: { not: null },
    },
    take: 2,
    orderBy: { slug: "asc" },
  });
  // Enough on the shelf, so the cost of the goods can be followed
  const counted = await save(
    saveStockChange(
      {},
      payload({
        productId: meter.id,
        reason: "COUNT",
        date: today,
        units: 100,
        unitCost: 6000,
        serials: "",
        notes: "",
      }),
    ),
  );
  check("stock counted", counted.ok ?? counted.to, counted);
  const before = await books();
  const area = deliveryAreas.find((a) => !a.district) ?? deliveryAreas[0];

  // A request from the website
  const asked = await submitQuote(
    { status: "idle" },
    form({
      name: "Test Person",
      company: "Test Mills Ltd",
      phone,
      email: "",
      preferredContact: "PHONE",
      items: JSON.stringify([{ slug: meter.slug, quantity: 3 }]),
      message: "Need it this month",
    }),
  );
  is("request sent", asked.status, "success");
  const request = await prisma.quoteRequest.findFirstOrThrow({
    where: { company: "Test Mills Ltd" },
    orderBy: { createdAt: "desc" },
  });
  is("it's a new lead", request.status, "NEW");
  is("staff see it", (await listLeads({ q: request.reference })).total, 1);
  const empty = await submitQuote(
    { status: "idle" },
    form({ name: "T", phone: "12", items: "[]" }),
  );
  check("an empty request is refused", empty.status === "error", empty);

  // A phone call, written down by staff
  who.role = "STAFF";
  const call = await save(
    saveLead(
      {},
      payload({
        id: null,
        customerId: null,
        source: "PHONE",
        sourceDetail: "",
        assignedToId: null,
        name: "Second Person",
        company: "",
        phone: "01799000222",
        email: "",
        city: "",
        preferredContact: "PHONE",
        items: [{ productId: camera.id, name: camera.name, quantity: 1 }],
        service: "",
        categorySlug: "",
        needsCalibration: false,
        message: "",
        next: "lead",
      }),
    ),
  );
  check("call saved as a lead", (await getLead(call.id)) !== null, call);

  // The quotation: 3 at 10,000, 5% off, 7.5% VAT
  const start = (await newQuotationValues({ lead: request.id })) as Any;
  is("the asked product is on it", start.lines[0].productId, meter.id);
  is("with the quantity", start.lines[0].quantity, 3);
  const words = {
    quoteRequestId: request.id,
    repairIds: [],
    reference: "",
    quoteDate: today,
    validUntil: today,
    deliveryTime: "",
    warranty: "",
    paymentTerms: "",
  };
  const lines = start.lines.map((l: Any) => ({ ...l, unitPrice: 10_000 }));
  const quote = await save(
    saveQuotation(
      {},
      payload(
        papers(
          { ...start, name: "Test Person", address: "Plot 5, Gazipur" },
          { ...words, lines, discount: 1500, vatPercent: 7.5 },
        ),
      ),
    ),
  );
  const saved = await prisma.quotation.findUniqueOrThrow({
    where: { id: quote.id },
  });
  is("quotation total", [saved.subtotal, saved.total], [30_000, 30_638]);
  const refused = await save(
    saveQuotation({}, payload(papers(start, { ...words, lines: [] }))),
  );
  check("no lines, no quotation", refused.fieldErrors?.lines, refused);
  await markQuotationSent(quote.id);
  is(
    "found by its number",
    (await listQuotations({ q: saved.number })).total,
    1,
  );
  const twin = await save(duplicateQuotation(quote.id));
  is(
    "staff can't delete one",
    (await save(deleteQuotation(twin.id))).error,
    "NOT ADMIN",
  );

  // Changed after it was sent: 4 pieces instead of 3
  const again = (await quotationValues(quote.id)) as Any;
  again.lines[0].quantity = 4;
  await save(
    saveQuotation(
      {},
      payload(
        papers(again, {
          ...words,
          quoteRequestId: null,
          lines: again.lines,
          vatPercent: 7.5,
        }),
      ),
    ),
  );
  await acceptQuotation({}, form({ token: saved.publicToken, note: "Go" }));
  const agreed = await prisma.quotation.findUniqueOrThrow({
    where: { id: quote.id },
  });
  is(
    "accepted by the customer",
    [agreed.status, agreed.total],
    ["ACCEPTED", 43_000],
  );

  // Their purchase order makes it a sales order
  const place = {
    id: quote.id,
    district: "Dhaka",
    zone: area.id,
    area: "",
    address: "Plot 5, Gazipur road",
    withPo: "1",
  };
  const noNumber = await save(
    convertQuotationToOrder({}, form({ ...place, poNumber: "", poDate: "" })),
  );
  check(
    "a PO needs its number and date",
    noNumber.fieldErrors?.poNumber && noNumber.fieldErrors?.poDate,
    noNumber,
  );
  const made = await save(
    convertQuotationToOrder(
      {},
      form({ ...place, poNumber: PO, poDate: today }),
    ),
  );
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: made.id },
    include: { items: true },
  });
  is("sales order", [order.total, order.items[0].quantity], [43_000, 4]);
  is("one order per quotation", (await quotationValues(quote.id)) === null);
  const po = await prisma.customerPo.findUniqueOrThrow({
    where: { quotationId: quote.id },
  });

  // Money before the goods
  const first = (await paymentFormValues({ po: po.id })) as Any;
  is("advance form knows the customer", first.customer.id, order.customerId);
  const advance = await save(
    savePayment(
      {},
      payment({ customerId: order.customerId, amount: 20_000, poId: po.id }),
    ),
  );
  check("advance recorded", advance.to, advance);

  // Two deliveries
  const one = (await newDeliveryValues(order.id)) as Any;
  is("all four can go", one.lines[0].quantity, 4);
  const sent = await save(saveDelivery({}, challan(one, [3], true)));
  const over = await save(saveDelivery({}, challan(one, [2], true)));
  check("not more than ordered", over.error || over.fieldErrors, over);
  await markDelivered(
    {},
    form({ id: sent.id, receivedBy: "Karim", deliveredOn: today }),
  );
  const rest = (await newDeliveryValues(order.id)) as Any;
  is("one left", rest.lines[0].quantity, 1);
  const last = await save(saveDelivery({}, challan(rest, [1], false)));
  await dispatchDelivery(last.id);
  await markDelivered(
    {},
    form({ id: last.id, receivedBy: "Karim", deliveredOn: today }),
  );
  is(
    "order delivered",
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
    "DELIVERED",
  );
  is("both challans under the PO", (await listDeliveries({ q: PO })).total, 2);

  // The invoice takes the advance
  const bill = (await newInvoiceValues({ order: order.id })) as Any;
  is("invoice knows its quotation", bill.invoice.quotationId, quote.id);
  const invoice = await save(
    saveInvoice(
      {},
      payload(
        papers(bill, {
          quotationId: bill.invoice.quotationId,
          orderId: bill.invoice.orderId,
          orderNumber: bill.invoice.orderNumber,
          invoiceDate: today,
          termDays: bill.invoice.termDays,
          dueDate: today,
          vatPercent: 7.5,
        }),
      ),
    ),
  );
  await markInvoiceSent(invoice.id);
  const due = async () =>
    prisma.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
      select: { status: true, total: true, amountPaid: true },
    });
  is("invoice total", await due(), {
    status: "SENT",
    total: 43_000,
    amountPaid: 0,
  });
  const apply = await save(
    savePayment(
      {},
      payment({
        id: advance.id,
        customerId: order.customerId,
        amount: 20_000,
        poId: po.id,
        allocations: [{ invoiceId: invoice.id, amount: 20_000 }],
      }),
    ),
  );
  check("advance put on the invoice", apply.to, apply);
  is("part paid", await due(), {
    status: "PARTIALLY_PAID",
    total: 43_000,
    amountPaid: 20_000,
  });
  const tooMuch = await save(
    savePayment(
      {},
      payment({
        customerId: order.customerId,
        amount: 23_000,
        allocations: [{ invoiceId: invoice.id, amount: 23_001 }],
      }),
    ),
  );
  check("not more than received", tooMuch.error || tooMuch.fieldErrors);
  // The customer kept 1,000 tax at source
  const final = await save(
    savePayment(
      {},
      payment({
        customerId: order.customerId,
        amount: 23_000,
        taxDeducted: 1000,
        allocations: [{ invoiceId: invoice.id, amount: 23_000 }],
      }),
    ),
  );
  check("the rest", final.to, final);
  is("paid", await due(), {
    status: "PAID",
    total: 43_000,
    amountPaid: 43_000,
  });
  is(
    "receipt",
    (await loadReceiptDoc(final.id))?.allocations[0].amount,
    23_000,
  );
  const paper = await loadInvoiceDoc({ id: invoice.id });
  is("the PO is on the invoice", paper?.po?.number, PO);
  is("printed total", paper && invoicePrintDoc(paper).total, 43_000);
  const flow = await getDealFlow({ quotation: quote.id });
  is(
    "every step done",
    flow?.steps.map((s) => s.state),
    flow?.steps.map(() => "done"),
  );
  is(
    "found by the PO everywhere",
    [
      (await listQuotations({ q: PO })).total,
      (await listOrders({ q: PO })).total,
      (await listInvoices({ q: PO })).total,
      (await listPayments({ q: PO })).total > 0,
    ],
    [1, 1, 1, true],
  );
  who.role = "ADMIN";
  const page = await getCustomer(order.customerId ?? "");
  is(
    "nothing left to pay",
    [page?.purchaseOrders[0].received, page?.purchaseOrders[0].due],
    [43_000, 0],
  );
  await agree("the books still agree", before);

  // What's in use can't disappear
  who.role = "STAFF";
  is(
    "staff can't delete a payment",
    (await save(deletePayment(final.id))).error,
    "NOT ADMIN",
  );
  who.role = "ADMIN";
  check(
    "a paid invoice can't be void",
    (await save(voidInvoice(invoice.id))).error,
  );
  await save(deletePayment(final.id));
  is("payment deleted, invoice open again", (await due()).amountPaid, 20_000);
  who.role = "STAFF";
  is(
    "staff can't delete a challan",
    (await save(deleteDelivery(sent.id))).error,
    "NOT ADMIN",
  );
  who.role = "ADMIN";
  check(
    "an invoice with money can't be deleted",
    (await save(deleteInvoice(invoice.id))).error,
  );
  await agree("the books agree after that", before);

  // An order from the website
  const fee = area.fee;
  const total = (meter.price ?? 0) * 2 + fee;
  const basket = {
    name: "Web Person",
    company: "",
    phone: "01799000333",
    email: "",
    district: "Khulna",
    zone: area.id,
    area: "",
    address: "House 1, Road 2, Khulna",
    notes: "",
    items: JSON.stringify([{ slug: meter.slug, quantity: 2 }]),
  };
  const wrong = await placeOrder(
    { status: "idle" },
    form({ ...basket, expectedTotal: String(total - 10) }),
  );
  check(
    "an old price is caught",
    wrong.status === "error" && wrong.code === "basket",
    wrong,
  );
  const placed = await placeOrder(
    { status: "idle" },
    form({ ...basket, expectedTotal: String(total) }),
  );
  if (placed.status !== "success") throw new Error(JSON.stringify(placed));
  is("order total", placed.total, total);
  const web = await prisma.order.findFirstOrThrow({
    where: { number: placed.number },
  });
  const tracked = await trackOrder(
    { status: "idle" },
    form({ number: placed.number, phone: basket.phone }),
  );
  check("the customer can follow it", tracked.status !== "error", tracked);
  const stranger = await trackOrder(
    { status: "idle" },
    form({ number: placed.number, phone: "01799000999" }),
  );
  is("nobody else can", stranger.status, "error");
  is(
    "a website order has four steps",
    (await getDealFlow({ order: web.id }))?.steps.map((s) => s.key),
    ["order", "delivery", "invoice", "payment"],
  );
  const box = (await newDeliveryValues(web.id)) as Any;
  const gone = await save(saveDelivery({}, challan(box, [2], true)));
  await markDelivered(
    {},
    form({ id: gone.id, receivedBy: "Web Person", deliveredOn: today }),
  );
  const webBill = (await newInvoiceValues({ order: web.id })) as Any;
  is("delivery charge on the invoice", webBill.deliveryFee, fee);
  const webInvoice = await save(
    saveInvoice(
      {},
      payload(
        papers(webBill, {
          quotationId: null,
          orderId: web.id,
          orderNumber: webBill.invoice.orderNumber,
          invoiceDate: today,
          termDays: webBill.invoice.termDays,
          dueDate: today,
          deliveryFee: fee,
        }),
      ),
    ),
  );
  const cash = await save(
    savePayment(
      {},
      payment({
        customerId: web.customerId,
        amount: total,
        allocations: [{ invoiceId: webInvoice.id, amount: total }],
      }),
    ),
  );
  check("cash on delivery received", cash.to, [webInvoice, cash]);
  is(
    "website order paid",
    (await getDealFlow({ order: web.id }))?.steps.map((s) => s.state),
    ["done", "done", "done", "done"],
  );
  await agree("the books agree at the end", before);
});
