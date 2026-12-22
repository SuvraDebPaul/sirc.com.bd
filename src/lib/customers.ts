// src/lib/customers.ts
// One customer record per phone number (the primary contact's, or any contact person's).
// Orders, quote requests and quotations call this to find (or start) the record they
// belong to. It fills in details the record is missing but
// never overwrites what staff have already set.
import "server-only";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";

export type Contact = {
  /** Normalised, e.g. +8801712345678 (see normalisePhone). */
  phone: string;
  name: string;
  company?: string | null;
  email?: string | null;
  city?: string | null;
  address?: string | null;
};

export async function linkCustomer(c: Contact): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const select = {
        id: true,
        company: true,
        email: true,
        city: true,
        address: true,
      } as const;
      // The primary contact's mobile first, then any contact person's
      const existing =
        (await prisma.customer.findUnique({
          where: { phone: c.phone },
          select,
        })) ??
        (
          await prisma.customerContact.findFirst({
            where: { phone: c.phone },
            orderBy: { createdAt: "asc" },
            select: { customer: { select } },
          })
        )?.customer ??
        null;
      if (!existing) {
        const created = await prisma.customer.create({
          data: {
            phone: c.phone,
            name: c.name,
            type: c.company ? "BUSINESS" : "INDIVIDUAL",
            company: c.company || null,
            email: c.email || null,
            city: c.city || null,
            address: c.address || null,
          },
          select: { id: true },
        });
        return created.id;
      }
      await prisma.customer.update({
        where: { id: existing.id },
        data: {
          lastSeenAt: new Date(),
          ...(!existing.company && c.company ? { company: c.company } : {}),
          ...(!existing.email && c.email ? { email: c.email } : {}),
          ...(!existing.city && c.city ? { city: c.city } : {}),
          // The latest delivery address is the useful one for the next quotation
          ...(c.address ? { address: c.address } : {}),
        },
      });
      return existing.id;
    } catch (e) {
      // Two forms from the same number at the same moment: the other one created it
      if (!isUniqueClash(e) || attempt) throw e;
    }
  }
  throw new Error("unreachable");
}
