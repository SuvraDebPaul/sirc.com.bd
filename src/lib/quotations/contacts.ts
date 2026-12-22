// src/lib/quotations/contacts.ts
// The people at a customer, as the quotation and invoice editors offer them: the main contact
// (on the customer record itself) first, then the contact persons. Safe for client code.
import { formatPhone } from "@/lib/admin/format";
import { normalisePhone } from "@/lib/forms/fields";

export type QuoteContact = {
  /** "main" for the customer's own contact, else the contact person's id. */
  id: string;
  /** "Mr. Ford Roy" */
  name: string;
  designation: string;
  /** Formatted mobile, or empty when there's none a quotation could use. */
  phone: string;
  email: string;
};

/** Prisma select matching contactsOf(). */
export const contactSelect = {
  name: true,
  designation: true,
  company: true,
  phone: true,
  email: true,
  address: true,
  contacts: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      salutation: true,
      name: true,
      designation: true,
      phone: true,
      email: true,
    },
  },
} as const;

type Person = {
  id: string;
  salutation?: string | null;
  name: string;
  designation: string | null;
  phone: string | null;
  email: string | null;
};

export const toContact = (p: Person): QuoteContact => ({
  id: p.id,
  name: [p.salutation, p.name].filter(Boolean).join(" "),
  designation: p.designation ?? "",
  // Land lines and extensions can't be a quotation's mobile number
  phone: p.phone && normalisePhone(p.phone) ? formatPhone(p.phone) : "",
  email: p.email ?? "",
});

export const contactsOf = (
  c: Omit<Person, "id" | "salutation"> & { contacts: Person[] },
): QuoteContact[] => [
  toContact({ ...c, id: "main" }),
  ...c.contacts.map(toContact),
];

/** For Kind Attention: "Dr. Rahim Uddin, Lab In-charge". */
export const contactLabel = (c: QuoteContact) =>
  c.designation ? `${c.name}, ${c.designation}` : c.name;

export const salutations = ["Mr.", "Ms.", "Mrs.", "Dr.", "Prof.", "Engr."];

/** "Mr. Ford Roy" → ["Mr.", "Ford Roy"]; no title → ["", name]. */
export function splitSalutation(full: string): [string, string] {
  const name = full.trim();
  const title = salutations.find((s) =>
    name.toLowerCase().startsWith(`${s.toLowerCase()} `),
  );
  return title ? [title, name.slice(title.length).trim()] : ["", name];
}

const plain = (name: string) =>
  splitSalutation(name)[1].replace(/\s+/g, " ").toLowerCase();

/** The person on file with this name (titles and capitals don't matter). */
export const findContact = (contacts: QuoteContact[], name: string) =>
  name.trim()
    ? (contacts.find((c) => c.name === name.trim()) ??
      contacts.find((c) => plain(c.name) === plain(name)) ??
      null)
    : null;
