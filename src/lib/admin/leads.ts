// src/lib/admin/leads.ts
// Reads for the quote request editor. Every function checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { shownItem, shownItemSelect } from "@/lib/catalog/naming";
import type { LeadFormOptions, LeadFormValues } from "@/lib/leads/form";
import { prisma } from "@/lib/prisma";
import { formatPhone } from "./format";

const UUID = /^[0-9a-f-]{36}$/i;
const key = () => Math.random().toString(36).slice(2, 10);

export async function leadFormOptions(): Promise<LeadFormOptions> {
  await requireStaff();
  const [staff, services, solutions] = await Promise.all([
    prisma.staff.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, designation: true },
    }),
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
  ]);
  return {
    staff,
    services: [
      {
        group: "Services",
        options: services.map((s) => ({ slug: s.slug, name: s.title })),
      },
      {
        group: "Solutions",
        options: solutions.map((s) => ({ slug: s.slug, name: s.name })),
      },
    ].filter((g) => g.options.length),
  };
}

/** A blank request (for a customer, if given), or an existing one to edit. */
export async function leadFormValues(params: {
  id?: string;
  customer?: string;
}): Promise<LeadFormValues | null> {
  const me = await requireStaff();
  if (params.id) {
    if (!UUID.test(params.id)) return null;
    const l = await prisma.quoteRequest.findUnique({
      where: { id: params.id },
      include: {
        items: { orderBy: { id: "asc" }, include: shownItemSelect },
        customer: { select: { id: true, name: true, company: true } },
      },
    });
    if (!l) return null;
    return {
      id: l.id,
      reference: l.reference,
      source: l.source,
      sourceDetail: l.sourceDetail ?? "",
      assignedToId: l.assignedToId,
      customer: l.customer
        ? {
            id: l.customer.id,
            label: l.customer.company || l.customer.name,
          }
        : null,
      name: l.name,
      company: l.company ?? "",
      phone: formatPhone(l.phone),
      email: l.email ?? "",
      city: l.city ?? "",
      preferredContact: l.preferredContact,
      items: l.items.map((i) => ({
        key: key(),
        productId: i.productId,
        name: shownItem(i),
        quantity: i.quantity,
      })),
      service: l.service ?? "",
      categorySlug: l.categorySlug ?? "",
      needsCalibration: l.needsCalibration,
      message: l.message ?? "",
    };
  }
  const c =
    params.customer && UUID.test(params.customer)
      ? await prisma.customer.findUnique({
          where: { id: params.customer },
          select: {
            id: true,
            name: true,
            company: true,
            phone: true,
            email: true,
            city: true,
          },
        })
      : null;
  return {
    id: null,
    reference: null,
    source: "PHONE",
    sourceDetail: "",
    assignedToId: me.id,
    customer: c ? { id: c.id, label: c.company || c.name } : null,
    name: c?.name ?? "",
    company: c?.company ?? "",
    phone: c ? formatPhone(c.phone) : "",
    email: c?.email ?? "",
    city: c?.city ?? "",
    preferredContact: "WHATSAPP",
    items: [{ key: key(), productId: null, name: "", quantity: 1 }],
    service: "",
    categorySlug: "",
    needsCalibration: false,
    message: "",
  };
}
