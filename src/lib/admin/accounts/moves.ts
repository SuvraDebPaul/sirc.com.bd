// src/lib/admin/accounts/moves.ts
// The kinds of money movement that aren't a payment, a bill or an expense, in plain words.
// Safe for client code.

export const moveKinds = [
  "TRANSFER",
  "OWNER_IN",
  "OWNER_OUT",
  "LOAN_IN",
  "LOAN_OUT",
  "TAX_PAID",
  "OTHER_IN",
  "ASSET_BOUGHT",
  "ASSET_SOLD",
  "ASSET_WORN",
] as const;
export type MoveKind = (typeof moveKinds)[number];

type MoveInfo = {
  label: string;
  /** For the coloured label on a list. */
  short: string;
  hint: string;
  /** Takes money out of an account. */
  from?: true;
  /** Puts money into an account. */
  to?: true;
  /** What to call `party`, and whether it has to be filled in. */
  party?: { label: string; example: string; required?: true };
  /** Dated before the books start, it changes nothing: refuse it. */
  onlyAfterStart?: true;
};

export const moveInfo: Record<MoveKind, MoveInfo> = {
  TRANSFER: {
    label: "Transfer between accounts",
    short: "Transfer",
    hint: "Cash put in the bank, bKash moved to the bank, cash withdrawn",
    from: true,
    to: true,
    onlyAfterStart: true,
  },
  OWNER_IN: {
    label: "Owner put money in",
    short: "Owner put in",
    hint: "Your own money, or a partner's, put into the business",
    to: true,
    party: { label: "Who put it in", example: "Owner or partner" },
    onlyAfterStart: true,
  },
  OWNER_OUT: {
    label: "Owner took money out",
    short: "Owner took out",
    hint: "Taken for yourself. Not a business cost, so profit stays the same",
    from: true,
    party: { label: "Who took it", example: "Owner or partner" },
    onlyAfterStart: true,
  },
  LOAN_IN: {
    label: "Loan received",
    short: "Loan received",
    hint: "From a bank or a person, to be paid back",
    to: true,
    party: { label: "Lender", example: "Bank or person", required: true },
  },
  LOAN_OUT: {
    label: "Loan paid back",
    short: "Loan paid back",
    hint: "The loan itself. Record interest as an expense",
    from: true,
    party: { label: "Lender", example: "Bank or person", required: true },
  },
  TAX_PAID: {
    label: "VAT or AIT paid to the government",
    short: "VAT or AIT paid",
    hint: "By challan, for the VAT and AIT charged on your invoices",
    from: true,
    party: { label: "Which tax", example: "VAT for November" },
  },
  OTHER_IN: {
    label: "Other income",
    short: "Other income",
    hint: "Bank interest, commission: income that isn't an invoice",
    to: true,
    party: { label: "What for", example: "Bank interest" },
  },
  ASSET_BOUGHT: {
    label: "Equipment or deposit paid",
    short: "Equipment or deposit",
    hint: "Things the business keeps: computers, a vehicle, an office deposit",
    from: true,
    party: { label: "What", example: "Office deposit", required: true },
  },
  ASSET_SOLD: {
    label: "Equipment sold or deposit returned",
    short: "Sold or returned",
    hint: "Money back for something the business had kept",
    to: true,
    party: { label: "What", example: "Office deposit", required: true },
  },
  ASSET_WORN: {
    label: "Equipment worth less",
    short: "Worth less",
    hint: "Worn out, broken or old. No money moves, but it lowers profit",
    party: { label: "What", example: "Delivery van", required: true },
  },
};

/** The kinds as the form offers them. */
export const moveGroups: { title: string; kinds: MoveKind[] }[] = [
  { title: "Your accounts", kinds: ["TRANSFER"] },
  { title: "Owner", kinds: ["OWNER_IN", "OWNER_OUT"] },
  { title: "Loans", kinds: ["LOAN_IN", "LOAN_OUT"] },
  { title: "Tax and other income", kinds: ["TAX_PAID", "OTHER_IN"] },
  {
    title: "Equipment and deposits",
    kinds: ["ASSET_BOUGHT", "ASSET_SOLD", "ASSET_WORN"],
  },
];

export const isMoveKind = (k: unknown): k is MoveKind =>
  moveKinds.includes(k as MoveKind);

export type MoneyMoveValues = {
  id: string | null;
  kind: MoveKind;
  /** "YYYY-MM-DD" */
  date: string;
  amount: number;
  charge: number;
  fromId: string | null;
  toId: string | null;
  party: string;
  reference: string;
  notes: string;
  /** Choices and context (not saved). */
  accounts: {
    id: string;
    name: string;
    /** In it now. Only for a new record: an old one is in the figure already. */
    balance?: number;
  }[];
  /** The day the books start, if it's set. */
  start: string | null;
};

export type StartValues = {
  start: string | null;
  today: string;
  accounts: { id: string; name: string; opening: number; isActive: boolean }[];
};
