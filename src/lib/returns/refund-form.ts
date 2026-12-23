// src/lib/returns/refund-form.ts
// The refund form's shape, shared with its server code. Safe for client code.
import type { PartyKind } from "../../../generated/prisma/enums";

export type RefundFormValues = {
  id: string | null;
  /** Its number, or the next one. */
  number: string;
  kind: PartyKind;
  party: { id: string; name: string };
  /** "YYYY-MM-DD" */
  date: string;
  currency: string;
  amount: number;
  amountTaka: number;
  mode: string;
  accountId: string | null;
  reference: string;
  notes: string;
  /** What can be paid back, by currency, and what that was in taka when it was paid. */
  free: { currency: string; amount: number; taka: number }[];
  modes: string[];
  accounts: { id: string; name: string }[];
};
