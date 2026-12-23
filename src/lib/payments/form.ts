// src/lib/payments/form.ts
// Shapes shared by the Record Payment form and its server code. Safe for client code.

/** An unpaid invoice the payment can be applied to. */
export type OpenInvoice = {
  id: string;
  number: string;
  /** "YYYY-MM-DD" */
  invoiceDate: string;
  dueDate: string;
  /** The customer's PO number it bills, if any. */
  poNumber: string | null;
  total: number;
  /** Still owed, not counting this payment. */
  balance: number;
  /** Applied from this payment (taka). */
  applied: number;
};

/** A customer PO to pick from: "PO-1123, dated 12 Dec 2026 (QT-0011025)". */
export type PoChoice = { id: string; label: string };

export type PaymentFormValues = {
  id: string | null;
  /** The receipt number, or the next one for a new payment. */
  number: string;
  customer: { id: string; label: string } | null;
  /** "YYYY-MM-DD" */
  date: string;
  amount: number;
  bankCharges: number;
  /** VAT and AIT the customer kept back to pay the government for us. */
  taxDeducted: number;
  mode: string;
  accountId: string | null;
  reference: string;
  notes: string;
  invoices: OpenInvoice[];
  /** The customer's PO an advance is paid against. */
  poId: string | null;
  /** This customer's POs, to pick from (not saved). */
  pos: PoChoice[];
  /** Choices (not saved). */
  modes: string[];
  accounts: { id: string; name: string }[];
};
