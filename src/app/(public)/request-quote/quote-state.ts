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

/** What was typed, from the form as it's sent. */
export function quoteFields(data: FormData): QuoteFields {
  const text = (key: string) => String(data.get(key) ?? "");
  return {
    name: text("name"),
    company: text("company"),
    phone: text("phone"),
    email: text("email"),
    city: text("city"),
    preferredContact: text("preferredContact") || "WHATSAPP",
    productSlug: text("productSlug"),
    categorySlug: text("categorySlug"),
    service: text("service"),
    quantity: text("quantity"),
    items: text("items"),
    needsCalibration: text("needsCalibration") === "on" ? "on" : "",
    message: text("message"),
  };
}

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
