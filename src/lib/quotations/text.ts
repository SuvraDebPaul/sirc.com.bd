// src/lib/quotations/text.ts
// Small text rules shared by the PDFs and the on-screen documents, so both read the same.

/** Text typed one point per line, without its bullets or empty lines. */
export const splitLines = (text: string | null) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•\-–*]+/, "").trim())
    .filter(Boolean);

/** Strips the trailing " :" and "#" that date labels carry. */
export const plainLabel = (label: string) => label.replace(/[\s:#]+$/, "");

/** "2", "2.5": no trailing zeros. */
export const qtyShort = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");

/** What prints when a line has no country of origin. */
export const DEFAULT_ORIGIN = "BD";

/** Named lines without a country of origin: they'd print as made in Bangladesh. */
export const missingOrigin = <
  T extends { name: string; origin: string | null },
>(
  items: T[],
) => items.filter((i) => i.name.trim() && !i.origin?.trim());

const plainName = (name: string) => name.replace(/\W+/g, "").toLowerCase();

/**
 * Who the document is for: "Mr. Ford Roy, Engineering Manager" gives a name and a role.
 * The contact under the company is left out when they're the one named in Kind Attention.
 */
export function addressee(
  to: { name: string; company: string | null },
  attention: string | null,
) {
  const [first, ...rest] = (attention ?? "").split(",");
  const name = first.trim();
  return {
    attentionName: name,
    attentionRole: rest.join(",").trim(),
    contactName:
      to.company && !(name && plainName(to.name) === plainName(name))
        ? to.name
        : null,
  };
}
