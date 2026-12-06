// src/app/(public)/request-quote/quote-state.ts
// Shared between the server action and the client form (types and initial state only).

export type QuoteFields = {
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  preferredContact: string;
  productSlug: string;
  categorySlug: string;
  service: string;
  quantity: string;
  /** Quote list as JSON [{ slug, quantity }]. */
  items: string;
  needsCalibration: string;
  message: string;
};

export type QuoteState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Partial<Record<string, string[]>>;
      /** What the visitor typed, so the form can show it again. */
      values: QuoteFields;
    }
  | { status: "success"; reference: string; productName?: string };

export const initialQuoteState: QuoteState = { status: "idle" };
