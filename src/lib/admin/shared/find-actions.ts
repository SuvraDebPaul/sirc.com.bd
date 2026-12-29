// src/lib/admin/shared/find-actions.ts
// The top bar's search: the newest few records of each kind that match a name or number.
"use server";

import { requireStaff } from "@/lib/auth/session";
import { caps, shownProduct } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { equipmentName } from "@/lib/repairs/repairs";

export type Found = {
  /** The back-office section, for the icon and the group heading. */
  section: string;
  href: string;
  title: string;
  detail: string;
};

const EACH = 4;

export async function quickFind(asked: string): Promise<Found[]> {
  await requireStaff();
  const term = String(asked).trim().slice(0, 60);
  if (term.length < 2) return [];
  const like = { contains: term, mode: "insensitive" as const };
  const digits = term.replace(/\D/g, "").replace(/^(88)?0/, "");
  const byPerson = [
    { name: like },
    { company: like },
    ...(digits.length >= 5 ? [{ phone: { contains: digits } }] : []),
  ];
  const latest = { orderBy: { createdAt: "desc" }, take: EACH } as const;
  const [
    customers,
    leads,
    quotations,
    orders,
    invoices,
    products,
    suppliers,
    purchases,
    warranties,
    repairs,
  ] = await Promise.all([
    prisma.customer.findMany({
      where: { OR: byPerson },
      ...latest,
      select: { id: true, name: true, company: true },
    }),
    prisma.quoteRequest.findMany({
      where: { OR: [{ reference: like }, ...byPerson] },
      ...latest,
      select: { id: true, reference: true, name: true, company: true },
    }),
    prisma.quotation.findMany({
      where: { OR: [{ number: like }, ...byPerson] },
      ...latest,
      select: { id: true, number: true, name: true, company: true },
    }),
    prisma.order.findMany({
      where: {
        OR: [{ number: like }, ...byPerson.filter((w) => !("company" in w))],
      },
      ...latest,
      select: { id: true, number: true, name: true },
    }),
    prisma.invoice.findMany({
      where: { OR: [{ number: like }, ...byPerson] },
      ...latest,
      select: { id: true, number: true, name: true, company: true },
    }),
    prisma.product.findMany({
      where: { OR: [{ name: like }, { model: like }, { sku: like }] },
      ...latest,
      select: {
        id: true,
        name: true,
        model: true,
        brand: { select: { name: true } },
      },
    }),
    prisma.supplier.findMany({
      where: { name: like },
      ...latest,
      select: { id: true, name: true },
    }),
    prisma.purchase.findMany({
      where: { OR: [{ number: like }, { billNumber: like }] },
      ...latest,
      select: {
        id: true,
        number: true,
        supplier: { select: { name: true } },
      },
    }),
    prisma.warrantyCertificate.findMany({
      where: { OR: [{ number: like }, { serials: like }] },
      ...latest,
      select: {
        id: true,
        number: true,
        productName: true,
        brand: true,
        model: true,
      },
    }),
    prisma.repairJob.findMany({
      where: { OR: [{ number: like }, { serial: like }, ...byPerson] },
      ...latest,
      select: {
        id: true,
        number: true,
        productName: true,
        brand: true,
        model: true,
      },
    }),
  ]);
  const doc = (
    section: string,
    r: { id: string; name: string; company?: string | null },
    number: string,
  ): Found => ({
    section,
    href: `${section}/${r.id}`,
    title: number,
    detail: r.company || r.name,
  });
  return [
    ...customers.map((c) => ({
      section: "/admin/customers",
      href: `/admin/customers/${c.id}`,
      title: c.company || c.name,
      detail: c.company ? c.name : "",
    })),
    ...quotations.map((q) => doc("/admin/quotations", q, q.number)),
    ...orders.map((o) => doc("/admin/orders", o, o.number)),
    ...invoices.map((i) => doc("/admin/invoices", i, i.number)),
    ...leads.map((l) => doc("/admin/leads", l, l.reference)),
    ...products.map((p) => ({
      section: "/admin/products",
      href: `/admin/products/${p.id}`,
      title: shownProduct(p),
      detail: caps([p.brand?.name, p.model].filter(Boolean).join(" · ")),
    })),
    ...suppliers.map((s) => ({
      section: "/admin/suppliers",
      href: `/admin/suppliers/${s.id}`,
      title: s.name,
      detail: "",
    })),
    ...purchases.map((p) =>
      doc(
        "/admin/purchases",
        p.supplier && { id: p.id, name: p.supplier.name },
        p.number,
      ),
    ),
    ...warranties.map((w) =>
      doc("/admin/warranties", { id: w.id, name: equipmentName(w) }, w.number),
    ),
    ...repairs.map((r) =>
      doc("/admin/repairs", { id: r.id, name: equipmentName(r) }, r.number),
    ),
  ];
}
