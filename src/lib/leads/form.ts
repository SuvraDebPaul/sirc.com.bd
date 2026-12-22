// src/lib/leads/form.ts
// Shapes shared by the quote request editor (client) and its server code.
import type {
  ContactPreference,
  LeadSource,
} from "../../../generated/prisma/enums";

export type LeadItemInput = {
  key: string;
  /** A catalogue product, or null for something typed in. */
  productId: string | null;
  name: string;
  quantity: number;
};

export type LeadFormValues = {
  id: string | null;
  reference: string | null;
  /** Website requests keep WEBSITE; the source can't be changed on them. */
  source: LeadSource;
  sourceDetail: string;
  assignedToId: string | null;
  customer: { id: string; label: string } | null;
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  preferredContact: ContactPreference;
  items: LeadItemInput[];
  service: string;
  /** Website requests from a category page; kept as it was. */
  categorySlug: string;
  needsCalibration: boolean;
  message: string;
};

export type LeadFormOptions = {
  staff: { id: string; name: string; designation: string | null }[];
  services: { group: string; options: { slug: string; name: string }[] }[];
};
