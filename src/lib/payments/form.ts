// src/lib/payments/form.ts
// Shapes shared by the Record Payment form and its server code. Safe for client code.

/** An unpaid invoice the payment can be applied to. */
export type OpenInvoice = {
  id: string;
  number: string;
  /** "YYYY-MM-DD" */
  invoiceDate: string;
  dueDate: string;
  total: number;
  /** Still owed, not counting this payment. */
  balance: number;
  /** Applied from this payment (taka). */
  applied: number;
};

export type PaymentFormValues = {
  id: string | null;
  /** The receipt number, or the next one for a new payment. */
  number: string;
  customer: { id: string; label: string } | null;
  /** "YYYY-MM-DD" */
  date: string;
  amount: number;
  bankCharges: number;
  mode: string;
  accountId: string | null;
  reference: string;
  notes: string;
  invoices: OpenInvoice[];
  /** Choices (not saved). */
  modes: string[];
  accounts: { id: string; name: string }[];
};
