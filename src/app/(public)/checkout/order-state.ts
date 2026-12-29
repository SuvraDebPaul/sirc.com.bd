// src/app/(public)/checkout/order-state.ts
// Shared between the order action and the checkout form (types and initial state only).

export type OrderFields = {
  name: string;
  company: string;
  phone: string;
  email: string;
  district: string;
  zone: string;
  area: string;
  address: string;
  notes: string;
};

/** What was typed, from the form as it's sent. */
export function orderFields(data: FormData): OrderFields {
  const text = (key: string) => String(data.get(key) ?? "");
  return {
    name: text("name"),
    company: text("company"),
    phone: text("phone"),
    email: text("email"),
    district: text("district"),
    zone: text("zone"),
    area: text("area"),
    address: text("address"),
    notes: text("notes"),
  };
}

export type OrderState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      /** "basket": products or prices changed, so the summary must be refreshed. */
      code?: "basket";
      fieldErrors?: Partial<Record<string, string[]>>;
      values: OrderFields;
    }
  | { status: "success"; number: string; total: number };

export const initialOrderState: OrderState = { status: "idle" };
