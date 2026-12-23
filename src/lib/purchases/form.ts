// src/lib/purchases/form.ts
// What the supplier, purchase, supplier payment and expense forms work with. Plain types,
// safe in client code.
import type { PoFile } from "@/lib/customer-po/po";

export type SupplierPerson = {
  name: string;
  designation: string;
  phone: string;
  email: string;
};

export type SupplierFormValues = {
  id: string | null;
  name: string;
  kind: "LOCAL" | "IMPORT";
  country: string;
  currency: string;
  contacts: SupplierPerson[];
  email: string;
  phone: string;
  website: string;
  address: string;
  taxId: string;
  paymentTermDays: number;
  bankDetails: string;
  remarks: string;
  isActive: boolean;
};

export const blankSupplier: SupplierFormValues = {
  id: null,
  name: "",
  kind: "LOCAL",
  country: "Bangladesh",
  currency: "BDT",
  contacts: [],
  email: "",
  phone: "",
  website: "",
  address: "",
  taxId: "",
  paymentTermDays: 0,
  bankDetails: "",
  remarks: "",
  isActive: true,
};

/** A supplier found by the picker. */
export type SupplierHit = {
  id: string;
  name: string;
  country: string | null;
  currency: string;
  paymentTermDays: number;
  /** "Ms. Li Na, Sales Manager" */
  people: string[];
};

export const MAX_PURCHASE_LINES = 100;

export type PurchaseLineInput = {
  /** Stable key for the editor's list (not stored). */
  key: string;
  productId: string | null;
  /** The sales order line it's bought for; null = stock. */
  orderItemId: string | null;
  /** "SO-261222-7KQ4 · ABC Mills", shown on the line (not stored). */
  forDeal: string | null;
  name: string;
  model: string;
  brand: string;
  details: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  /** "Last bought: USD 120.00 from ABC, 3 Dec 2026" (not stored). */
  lastBought: string | null;
};

export type PurchaseFormValues = {
  id: string | null;
  number: string | null;
  supplier: SupplierHit | null;
  attention: string;
  reference: string;
  orderDate: string;
  expectedDate: string;
  currency: string;
  exchangeRate: number;
  lines: PurchaseLineInput[];
  discount: number;
  freight: number;
  vatPercent: number;
  adjustment: number;
  shipping: string;
  paymentTerms: string;
  deliverTo: string;
  notes: string;
  signedById: string | null;
  /** Already paid: the supplier and currency are fixed and the total can't go below it. */
  amountPaid: number;
};

/** A sales order offered under "Add items from a sales order". */
export type OrderToBuy = { id: string; label: string; detail: string };

/** An unpaid (or part-paid) purchase the supplier can be paid for. */
export type OpenPurchase = {
  id: string;
  number: string;
  orderDate: string;
  billNumber: string | null;
  dueDate: string | null;
  currency: string;
  total: number;
  /** Still to pay, not counting this payment. */
  balance: number;
  /** Applied by this payment. */
  applied: number;
};

export type SupplierPaymentFormValues = {
  id: string | null;
  number: string;
  supplier: { id: string; label: string } | null;
  date: string;
  currency: string;
  amount: number;
  amountTaka: number;
  mode: string;
  modes: string[];
  accountId: string | null;
  accounts: { id: string; name: string }[];
  reference: string;
  notes: string;
  purchases: OpenPurchase[];
};

export type ExpenseFormValues = {
  id: string | null;
  number: string;
  date: string;
  category: string;
  categories: string[];
  amount: number;
  mode: string;
  modes: string[];
  accountId: string | null;
  accounts: { id: string; name: string }[];
  payee: string;
  reference: string;
  notes: string;
  /** What the money was for; null is a running cost of the business. */
  link: { type: "purchase" | "order"; id: string; label: string } | null;
  fileName: string | null;
};

export type SavedFile = PoFile;

/** Categories used until some are typed in Settings. */
export const defaultExpenseCategories = [
  "Freight",
  "Customs duty & taxes",
  "C&F agent",
  "Bank & LC charges",
  "Insurance",
  "Transport",
  "Installation & service",
  "Salary",
  "Office rent",
  "Utilities",
  "Phone & internet",
  "Travel & food",
  "Office supplies",
  "Marketing",
  "Repair & maintenance",
  "Other",
];
