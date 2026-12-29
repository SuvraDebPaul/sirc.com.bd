// src/lib/admin/shared/list-params.ts
// Page size and search shared by the lists.
import "server-only";
import { normalisePhone } from "@/lib/forms/phone";

export const PAGE_SIZE = 25;

export type ListParams = { status?: string; q?: string; page?: string };

export const pageNumber = (page?: string) =>
  Math.max(1, Math.min(1000, Number.parseInt(page ?? "1", 10) || 1));

/** Search by reference, phone (any format), name or company. */
export function textSearch(
  q: string | undefined,
  refField: "number" | "reference",
) {
  const term = q?.trim().slice(0, 100);
  if (!term) return undefined;
  const phone = normalisePhone(term);
  return [
    { [refField]: { contains: term.toUpperCase() } },
    { phone: phone ?? { contains: term.replace(/\D/g, "") || term } },
    { name: { contains: term, mode: "insensitive" as const } },
    { company: { contains: term, mode: "insensitive" as const } },
  ];
}
