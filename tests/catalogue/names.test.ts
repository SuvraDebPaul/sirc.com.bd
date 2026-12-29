// tests/catalogue/names.test.ts
// Brand and model in capitals on every paper and page, and the Excel file.

import { shownProduct } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { check as t, test } from "../helpers";

test(async () => {
  process.env.SMTP_HOST = "fake.test";
  process.env.MAIL_FROM = "t@example.test";
  process.env.ORDER_ALERT_EMAILS = "s@example.test";
  const Q = await import("@/lib/admin/sales/quotations");
  const QA = await import("@/lib/admin/sales/quotation-actions");
  const { keepsDetails, isNewPrice } = await import("@/lib/quotations/form");
  const { loadQuotationDoc } = await import("@/lib/quotations/document");
  const { orderLines } = await import("@/lib/admin/sales/fulfilment");
  const p =
    (await prisma.product.findFirst({
      where: {
        status: "ACTIVE",
        priceMode: "FIXED",
        price: { gt: 0 },
        stockStatus: { not: "OUT_OF_STOCK" },
        model: { contains: "ti" },
        brand: { name: "Fluke" },
      },
      include: { brand: true },
    })) ??
    (await prisma.product.findFirst({
      where: {
        status: "ACTIVE",
        priceMode: "FIXED",
        price: { gt: 0 },
        stockStatus: { not: "OUT_OF_STOCK" },
        brand: { name: "Fluke" },
      },
      include: { brand: true },
    }));
  const shown = shownProduct(p as any);
  console.log("product:", p?.name, "->", shown);
  t("differs", shown !== p?.name);
  // a quotation from the product
  const v: any = await Q.newQuotationValues({ product: p?.id } as any);
  const l = v.lines[0];
  t("form name in capitals", l.name === shown, l.name);
  t("box keeps the saved model", l.model === p?.model);
  t("nothing to save to the product", !keepsDetails(l) && !isNewPrice(l));
  const cust = await prisma.customer.findFirst({
    where: { company: { not: null } },
  });
  const send = async (lines: any[], id: string | null = null) => {
    const fd = new FormData();
    fd.set(
      "payload",
      JSON.stringify({
        ...v,
        id,
        customerId: cust?.id,
        name: cust?.name,
        company: cust?.company,
        phone: cust?.phone,
        email: "",
        address: "Dhaka",
        subject: `Supply of ${p?.name}`,
        lines: lines.map((x) => ({
          ...x,
          keepDetails: keepsDetails(x),
          keepPrice: isNewPrice(x) && x.keepPrice === true,
        })),
        repairIds: [],
      }),
    );
    try {
      return await QA.saveQuotation({} as any, fd);
    } catch (e: any) {
      return e.message;
    }
  };
  const r: any = await send([l]);
  t("quotation saves", String(r).startsWith("REDIRECT"), JSON.stringify(r));
  const qid = String(r).match(/quotations\/([0-9a-f-]{36})/)?.[1] ?? "";
  const same = await prisma.product.findUnique({ where: { id: p?.id } });
  t(
    "product untouched",
    same?.name === p?.name &&
      same?.model === p?.model &&
      +same?.updatedAt === +p?.updatedAt,
  );
  const doc = await loadQuotationDoc({ id: qid });
  t("paper: name", doc?.items[0].name === shown, doc?.items[0].name);
  t(
    "paper: brand+model",
    doc?.items[0].brand === p?.brand?.name.toUpperCase() &&
      doc?.items[0].model === p?.model?.toUpperCase(),
  );
  t("paper: subject", doc?.subject === `Supply of ${shown}`, doc?.subject);
  // saving a new origin back to the product still works and keeps its name as typed
  const ev: any = await Q.quotationValues(qid);
  const l2 = { ...ev.lines[0], origin: "Test Country", keepDetails: true };
  const r2 = await send([l2], qid);
  t("edit saves", String(r2).startsWith("REDIRECT"), JSON.stringify(r2));
  const after = await prisma.product.findUnique({ where: { id: p?.id } });
  t(
    "country kept, name and model as saved",
    after?.countryOfOrigin === "Test Country" &&
      after?.name === p?.name &&
      after?.model === p?.model,
    [after?.name, after?.countryOfOrigin],
  );
  // to a sales order
  await prisma.quotation.update({
    where: { id: qid },
    data: { status: "SENT", sentAt: new Date() },
  });
  await QA.setQuotationOutcome?.(qid, "ACCEPTED" as any).catch?.(() => {});
  const q1 = await prisma.quotation.findUnique({ where: { id: qid } });
  if (q1?.status !== "ACCEPTED")
    await prisma.quotation.update({
      where: { id: qid },
      data: { status: "ACCEPTED", acceptedAt: new Date() } as any,
    });
  const of = new FormData();
  for (const [k, x] of Object.entries({
    id: qid,
    district: "Dhaka",
    zone: "rest-of-country",
    area: "",
    address: "House 1, Road 2",
  }))
    of.set(k, x);
  let cr: any;
  try {
    cr = await QA.convertQuotationToOrder({} as any, of);
  } catch (e: any) {
    cr = e.message;
  }
  const o = await prisma.order.findFirst({
    where: { quotation: { id: qid } },
    include: { items: true },
  });
  t("sales order made", o, JSON.stringify(cr));
  if (o) {
    const lines: any = await orderLines(o.id);
    const x = (lines.lines ?? lines)[0];
    t(
      "challan line matched to its quotation",
      (x.name === shown && x.origin !== undefined) || x.model === p?.model,
      JSON.stringify(x).slice(0, 200),
    );
  }
  // website: order, tracking, basket, quote request, emails
  const { getLiveItems } = await import("@/lib/cart/actions");
  t("basket name", (await getLiveItems([p?.slug]))[0].name === shown);
  const RQ = await import("../../src/app/(public)/request-quote/actions");
  const rf = new FormData();
  for (const [k, x] of Object.entries({
    name: "Test Person",
    phone: "01711000999",
    email: "c@example.test",
    preferredContact: "PHONE",
    productSlug: p?.slug,
    quantity: "2",
    message: "Need it",
  }))
    rf.set(k, x);
  const fn = (RQ as any)[
    Object.keys(RQ).find((k) => typeof (RQ as any)[k] === "function")!
  ];
  const rs = await fn({ status: "idle" }, rf);
  t(
    "quote request",
    rs.status === "success" && rs.productName === shown,
    JSON.stringify(rs).slice(0, 300),
  );
  const old = await prisma.order.findFirst({
    where: {
      items: {
        some: {
          productName: { startsWith: "Fluke" },
          productId: { not: null },
        },
      },
    },
    include: { items: { include: { product: { include: { brand: true } } } } },
  });
  const M = await import("@/lib/mail/alerts");
  await Promise.allSettled((globalThis as any).__after ?? []);
  await M.alertNewOrder(old?.id);
  await M.emailOrderReceived(old?.id);
  await M.emailQuotation(qid, {} as any).catch(() => {});
  const sent = ((await import("nodemailer")) as any).sent;
  const body = sent.map((m: any) => m.html + m.text).join("\n");
  console.log(
    "emails caught:",
    sent.length,
    sent.map((m: any) => m.subject),
  );
  t(
    "emails in capitals",
    sent.length > 1 &&
      !body.includes(p?.name) &&
      !old?.items.some(
        (i) =>
          shownProduct({
            name: i.productName,
            model: i.product?.model ?? null,
            brand: i.product?.brand ?? null,
          }) !== i.productName && body.includes(i.productName),
      ),
  );
  const T = await import("../../src/app/(public)/track/actions");
  const tf = new FormData();
  tf.set("number", old?.number);
  tf.set("phone", old?.phone);
  const tr: any = await (T as any)[
    Object.keys(T).find((k) => typeof (T as any)[k] === "function")!
  ]({ status: "idle" }, tf);
  t(
    "tracking",
    JSON.stringify(tr).includes("FLUKE"),
    JSON.stringify(tr).slice(0, 300),
  );
  // Excel: an unchanged export still changes nothing
  const { getProductsForExport } = await import(
    "@/lib/admin/catalogue/products"
  );
  const { checkRows } = await import("@/lib/admin/catalogue/product-import");
  const { toCells, categoryPath } = await import(
    "@/lib/admin/catalogue/product-sheet"
  );
  const { toFormValues } = await import("@/lib/catalog/form");
  const all = await getProductsForExport({ status: "all" } as any);
  const rows = all.map((x: any, i: number) => ({
    row: i + 2,
    cells: Object.fromEntries(
      Object.entries(
        toCells({
          values: toFormValues(x),
          brand: x.brand?.name ?? "",
          category: categoryPath(x.category.name, x.category.parent?.name),
        }),
      )
        .filter(([k]) => k !== "photos")
        .map(([k, c]) => [k, String(c)]),
    ),
  }));
  const res = await checkRows(rows as any);
  const kinds: any = {};
  for (const x of res) kinds[x.kind] = (kinds[x.kind] ?? 0) + 1;
  console.log("excel", all.length, kinds);
  t(
    "excel unchanged",
    kinds.same === all.length,
    res.find((x) => x.kind !== "same"),
  );
  t(
    "excel keeps names as typed",
    rows.some((r: any) => r.cells.name === p?.name),
  );
  t(
    "excel result list in capitals",
    res.some((x) => x.name === shown),
  );
});
