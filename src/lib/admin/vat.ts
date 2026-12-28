// src/lib/admin/vat.ts
// Reads for the VAT pages: what a Mushak form starts from, the forms, and a month's summary.
// Every function checks the session itself.
import "server-only";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { TAKA } from "@/lib/purchases/money";
import { dayOf, dhakaToday } from "@/lib/quotations/dates";
import { equipmentName } from "@/lib/repairs/repairs";
import { monthEnd, monthStart } from "@/lib/reports/period";
import { shareOut } from "@/lib/returns/credit";
import {
  fiscalYearOf,
  readBin,
  returnDue,
  type VatFormValues,
  type VatInput,
  type VatLine,
  vatNumber,
} from "@/lib/vat/forms";
import type {
  DeliveryStatus,
  VatFormKind,
} from "../../../generated/prisma/enums";
import type { Db } from "./stock-levels";

const UUID = /^[0-9a-f-]{36}$/i;
const date = (d: string) => new Date(`${d}T00:00:00Z`);
/** Midnight in Dhaka. */
const dhaka = (d: string) => new Date(`${d}T00:00:00+06:00`);
const dhakaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" });
const dhakaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  hour: "2-digit",
  minute: "2-digit",
});
export const issuedDay = (d: Date) => dhakaDay.format(d);
export const issuedTime = (d: Date) => dhakaTime.format(d);

const nameOf = (c: { name: string; company: string | null }) =>
  c.company || c.name;
/** What the goods are: brand and model belong in it. */
const described = (
  productName: string,
  line: { brand: string | null; model: string | null } | null,
) =>
  equipmentName({
    productName,
    brand: line?.brand ?? null,
    model: line?.model ?? null,
  });

/** Each kind has its own series, starting again every fiscal year. */
export const vatCounterKey = (kind: VatFormKind, fiscalYear: string) =>
  `vat-${kind === "INVOICE" ? "6.3" : "6.7"}-${fiscalYear}`;

const nextSerial = async (kind: VatFormKind, fiscalYear: string) =>
  (
    await prisma.documentCounter.findUnique({
      where: { key: vatCounterKey(kind, fiscalYear) },
      select: { next: true },
    })
  )?.next ?? 1;

export async function getVatSettings() {
  await requireStaff();
  const row = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: {
      vatName: true,
      vatBin: true,
      vatAddress: true,
      legalName: true,
      address: true,
    },
  });
  const fiscalYear = fiscalYearOf(dhakaToday());
  return {
    fiscalYear,
    name: row?.vatName || row?.legalName || "",
    bin: row?.vatBin ?? "",
    address: row?.vatAddress || row?.address || "",
    ready: Boolean(row?.vatBin && row.vatName && row.vatAddress),
    nextInvoice: await nextSerial("INVOICE", fiscalYear),
    nextCredit: await nextSerial("CREDIT", fiscalYear),
  };
}

export const activeForm = { cancelledAt: null };

/** The lines and money a form is made from. Also used inside the save's transaction. */
export async function vatSource(
  kind: VatFormKind,
  id: string,
  db: Db = prisma,
) {
  if (!UUID.test(id)) return null;
  const invoiceSelect = {
    id: true,
    number: true,
    status: true,
    invoiceDate: true,
    name: true,
    company: true,
    address: true,
    subtotal: true,
    discount: true,
    deliveryFee: true,
    vatPercent: true,
    vatAmount: true,
    total: true,
    customer: { select: { taxId: true } },
    items: { orderBy: { position: "asc" } },
    vatForms: { where: activeForm },
    signedBy: { select: { name: true, designation: true } },
    createdBy: { select: { name: true, designation: true } },
    order: {
      select: {
        deliveries: {
          where: {
            status: { in: ["DISPATCHED", "DELIVERED"] as DeliveryStatus[] },
          },
          orderBy: { date: "desc" },
          take: 1,
          select: { address: true, method: true, trackingRef: true },
        },
      },
    },
  } as const;
  if (kind === "INVOICE") {
    const inv = await db.invoice.findUnique({
      where: { id },
      select: invoiceSelect,
    });
    if (!inv) return null;
    const nets = shareOut(
      inv.items.map((i) => i.lineTotal),
      inv.subtotal - inv.discount,
      TAKA,
    );
    const problem =
      inv.status === "DRAFT"
        ? "This invoice is a draft: send it first."
        : inv.status === "VOID"
          ? "This invoice is void."
          : inv.vatForms.length
            ? `It already has Mushak 6.3 number ${vatNumber(inv.vatForms[0])}.`
            : null;
    const input: VatInput = {
      lines: inv.items.map((i, n) => ({
        name: described(i.name, i),
        unit: i.unit,
        quantity: i.quantity,
        amount: nets[n],
        taxable: i.taxable,
      })),
      extra: inv.deliveryFee,
      vatAmount: inv.vatAmount,
    };
    return {
      problem,
      input,
      number: inv.number,
      day: dayOf(inv.invoiceDate),
      invoice: inv,
      form: null,
      reason: null,
      total: inv.total,
    };
  }
  const note = await db.creditNote.findUnique({
    where: { id },
    include: {
      invoice: { select: invoiceSelect },
      items: {
        orderBy: { position: "asc" },
        include: {
          invoiceItem: { select: { taxable: true, brand: true, model: true } },
        },
      },
      vatForms: { where: activeForm },
    },
  });
  if (!note?.invoice) return null;
  const form = note.invoice.vatForms[0] ?? null;
  const problem = !form
    ? "Its invoice has no Mushak 6.3, so there's nothing to correct."
    : note.vatForms.length
      ? `It already has Mushak 6.7 number ${vatNumber(note.vatForms[0])}.`
      : null;
  const input: VatInput = {
    lines: note.items
      .filter((i) => i.invoiceItemId)
      .map((i) => ({
        name: described(i.name, i.invoiceItem),
        unit: i.unit,
        quantity: i.quantity,
        amount: Number(i.amount),
        taxable: i.invoiceItem?.taxable ?? true,
      })),
    extra: note.items
      .filter((i) => !i.invoiceItemId)
      .reduce((n, i) => n + Math.max(0, Number(i.amount)), 0),
    vatAmount: Number(note.vatAmount),
  };
  return {
    problem,
    input,
    number: note.number,
    day: dayOf(note.date),
    invoice: note.invoice,
    form,
    reason: note.reason,
    total: Number(note.total),
  };
}

/** What the issue form starts from; an error when it can't be issued. */
export async function vatFormValues(
  kind: VatFormKind,
  id: string,
): Promise<VatFormValues | { error: string; number: string } | null> {
  const staff = await requireStaff();
  const [s, me] = await Promise.all([
    vatSource(kind, id),
    prisma.staff.findUnique({
      where: { id: staff.id },
      select: { name: true, designation: true },
    }),
  ]);
  if (!s) return null;
  if (s.problem) return { error: s.problem, number: s.number };
  const { invoice: inv, form } = s;
  const now = new Date();
  const day = issuedDay(now);
  const fiscalYear = fiscalYearOf(day);
  const sent = inv.order?.deliveries[0];
  const signer = inv.signedBy ?? me;
  return {
    kind,
    sourceId: id,
    sourceNumber: s.number,
    sourceDay: s.day,
    input: s.input,
    rate: form ? form.vatPercent : inv.vatAmount ? inv.vatPercent : null,
    included: form?.included ?? false,
    total: s.total,
    number: vatNumber({
      serial: await nextSerial(kind, fiscalYear),
      fiscalYear,
    }),
    date: day,
    time: issuedTime(now),
    buyerName: form?.buyerName ?? nameOf(inv),
    buyerBin: form?.buyerBin ?? readBin(inv.customer.taxId) ?? "",
    buyerAddress: form?.buyerAddress ?? inv.address ?? "",
    destination: form?.destination ?? sent?.address ?? inv.address ?? "",
    vehicle: form
      ? ""
      : [sent?.method, sent?.trackingRef].filter(Boolean).join(" "),
    signerName: signer?.name ?? "",
    signerDesignation: signer?.designation ?? "",
    against: form ? vatNumber(form) : null,
  };
}

export async function getVatForm(id: string) {
  await requireStaff();
  if (!UUID.test(id)) return null;
  const f = await prisma.vatForm.findUnique({
    where: { id },
    include: {
      invoice: { select: { id: true, number: true } },
      creditNote: { select: { id: true, number: true } },
      against: {
        select: { id: true, serial: true, fiscalYear: true, issuedAt: true },
      },
      corrections: {
        where: activeForm,
        select: { id: true, serial: true, fiscalYear: true },
      },
      createdBy: { select: { name: true } },
    },
  });
  return (
    f && {
      ...f,
      number: vatNumber(f),
      lines: f.lines as unknown as VatLine[],
    }
  );
}

/** For the panels on the invoice and credit note pages. */
export async function vatFormFor(from: {
  invoiceId?: string;
  creditNoteId?: string;
}) {
  await requireStaff();
  const f = await prisma.vatForm.findFirst({
    where: { ...from, ...activeForm },
    select: { id: true, serial: true, fiscalYear: true, issuedAt: true },
  });
  return f && { ...f, number: vatNumber(f) };
}

/* ------------------------------------------------------------- a month */

/** "2026-12", or the month before this one while its return is still due. */
export function readMonth(asked: string | undefined, today = dhakaToday()) {
  if (asked && /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked)) return asked;
  const now = today.slice(0, 7);
  if (Number(today.slice(8)) > 15) return now;
  const [y, m] = now.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export async function vatMonth(month: string) {
  await requireAdmin();
  const from = monthStart(month);
  const to = monthEnd(month);
  const days = { gte: date(from), lte: date(to) };
  const nextDay = new Date(dhaka(to).getTime() + 86_400_000);
  const [forms, invoices, notes, purchases, taxPaid, kept] = await Promise.all([
    prisma.vatForm.findMany({
      where: { issuedAt: { gte: dhaka(from), lt: nextDay } },
      orderBy: [{ issuedAt: "asc" }, { serial: "asc" }],
      include: {
        invoice: { select: { id: true, number: true } },
        creditNote: { select: { id: true, number: true } },
      },
    }),
    prisma.invoice.findMany({
      where: {
        status: { in: ["SENT", "PARTIALLY_PAID", "PAID"] },
        invoiceDate: days,
        vatForms: { none: activeForm },
      },
      orderBy: [{ invoiceDate: "asc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        invoiceDate: true,
        name: true,
        company: true,
        vatAmount: true,
        total: true,
      },
    }),
    prisma.creditNote.findMany({
      where: {
        kind: "CUSTOMER",
        date: days,
        vatForms: { none: activeForm },
        invoice: { vatForms: { some: activeForm } },
      },
      orderBy: { date: "asc" },
      select: {
        id: true,
        number: true,
        date: true,
        total: true,
        invoice: { select: { name: true, company: true } },
      },
    }),
    prisma.purchase.findMany({
      where: {
        status: "RECEIVED",
        vatAmount: { gt: 0 },
        OR: [
          { billDate: days },
          { billDate: null, receivedDate: days },
          { billDate: null, receivedDate: null, orderDate: days },
        ],
      },
      orderBy: { orderDate: "asc" },
      select: {
        id: true,
        number: true,
        billNumber: true,
        billDate: true,
        receivedDate: true,
        orderDate: true,
        currency: true,
        exchangeRate: true,
        total: true,
        vatAmount: true,
        creditNotes: { select: { net: true, vatAmount: true } },
        supplier: { select: { name: true, taxId: true } },
      },
    }),
    prisma.moneyMove.aggregate({
      where: { kind: "TAX_PAID", date: days },
      _sum: { amount: true },
    }),
    prisma.paymentReceived.aggregate({
      where: { date: days },
      _sum: { taxDeducted: true },
    }),
  ]);
  const rows = forms.map((f) => ({
    id: f.id,
    kind: f.kind,
    number: vatNumber(f),
    day: issuedDay(f.issuedAt),
    time: issuedTime(f.issuedAt),
    buyer: f.buyerName,
    bin: f.buyerBin,
    value: f.value,
    vat: f.vatAmount,
    cancelled: f.cancelledAt !== null,
    source: f.invoice ?? f.creditNote,
    lines: f.lines as unknown as VatLine[],
  }));
  const good = rows.filter((r) => !r.cancelled);
  const sum = (kind: VatFormKind, k: "value" | "vat") =>
    good.reduce((n, r) => n + (r.kind === kind ? r[k] : 0), 0);
  /** Sales less credit notes, by VAT rate, as the return asks for them. */
  const rates = new Map<number, { value: number; vat: number }>();
  for (const r of good)
    for (const l of r.lines) {
      const sign = r.kind === "INVOICE" ? 1 : -1;
      const had = rates.get(l.rate) ?? { value: 0, vat: 0 };
      rates.set(l.rate, {
        value: had.value + sign * l.value,
        vat: had.vat + sign * l.vat,
      });
    }
  const bought = purchases.map((p) => {
    const taka = (n: number) => Math.round(n * Number(p.exchangeRate));
    const back = (k: "net" | "vatAmount") =>
      p.creditNotes.reduce((n, c) => n + Number(c[k]), 0);
    const vat = Number(p.vatAmount);
    return {
      id: p.id,
      number: p.number,
      bill: p.billNumber,
      day: dayOf(p.billDate ?? p.receivedDate ?? p.orderDate),
      supplier: p.supplier.name,
      bin: readBin(p.supplier.taxId),
      value: taka(Number(p.total) - vat - back("net")),
      vat: taka(vat - back("vatAmount")),
    };
  });
  return {
    month,
    due: returnDue(month),
    rows,
    sales: { value: sum("INVOICE", "value"), vat: sum("INVOICE", "vat") },
    credits: { value: sum("CREDIT", "value"), vat: sum("CREDIT", "vat") },
    vat: sum("INVOICE", "vat") - sum("CREDIT", "vat"),
    rates: [...rates]
      .map(([rate, r]) => ({ rate, ...r }))
      .sort((a, b) => b.rate - a.rate),
    missing: [
      ...invoices.map((i) => ({
        id: i.id,
        kind: "INVOICE" as const,
        number: i.number,
        day: dayOf(i.invoiceDate),
        party: nameOf(i),
        total: i.total,
      })),
      ...notes.map((n) => ({
        id: n.id,
        kind: "CREDIT" as const,
        number: n.number,
        day: dayOf(n.date),
        party: n.invoice ? nameOf(n.invoice) : "",
        total: Number(n.total),
      })),
    ],
    bought,
    boughtVat: bought.reduce((n, b) => n + b.vat, 0),
    taxPaid: taxPaid._sum.amount ?? 0,
    kept: kept._sum.taxDeducted ?? 0,
  };
}
