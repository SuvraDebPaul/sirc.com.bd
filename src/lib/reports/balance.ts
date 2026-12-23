// src/lib/reports/balance.ts
// The balance sheet's arithmetic, with no database access. Whole taka.

/** What the business has and owes at the end of one day. */
export type Position = {
  /** In the accounts; below zero when overdrawn. */
  money: number;
  /** Unpaid invoices. */
  customersOwe: number;
  /** Paid by customers, not used on an invoice yet. */
  customerAdvances: number;
  /** Unpaid bills. */
  suppliersOwed: number;
  /** Paid to suppliers for goods or bills not here yet. */
  supplierAdvances: number;
  /** Import costs of goods that are here, paid later. */
  importCostsOwed: number;
  /** Stock on the shelf at average cost. */
  shelf: number;
  /** Goods billed but not here, and import costs already paid for them. */
  onTheWay: number;
  /** Delivered to customers, not invoiced yet, at cost. */
  sentNotInvoiced: number;
  /** Invoiced but on no challan, at cost: still counted on the shelf. */
  invoicedNotSent: number;
  /** VAT and AIT charged, less what customers kept back and what was paid. */
  tax: number;
  /** Loans by lender. */
  loans: { party: string; amount: number }[];
  equipment: number;
};

export type Growth = {
  ownerIn: number;
  ownerOut: number;
  profit: number;
  /** Stock counted in, corrected or returned, at cost. */
  counted: number;
};

type Line = { key: string; label: string; note?: string; amount: number };

const sum = (lines: { amount: number }[]) =>
  lines.reduce((n, l) => n + l.amount, 0);

/** Splits signed figures into what's owned and what's owed; nothing at zero. */
export function sidesOf(p: Position) {
  const have: Line[] = [];
  const owe: Line[] = [];
  const add = (
    amount: number,
    own: Omit<Line, "amount">,
    owed: Omit<Line, "amount">,
  ) => {
    if (amount > 0) have.push({ ...own, amount });
    if (amount < 0) owe.push({ ...owed, amount: -amount });
  };
  const has = (amount: number, line: Omit<Line, "amount">) =>
    add(amount, line, line);
  const owes = (amount: number, line: Omit<Line, "amount">) =>
    add(-amount, line, line);

  add(
    p.money,
    { key: "money", label: "Money in the accounts" },
    { key: "money", label: "Accounts overdrawn" },
  );
  has(p.customersOwe, {
    key: "customers",
    label: "Customers owe you",
    note: "Unpaid invoices",
  });
  has(p.supplierAdvances, {
    key: "supplier-advances",
    label: "Advances paid to suppliers",
    note: "For goods or bills not here yet",
  });
  has(p.shelf, {
    key: "stock",
    label: "Stock on the shelf",
    note: "At average cost",
  });
  has(p.onTheWay, {
    key: "on-the-way",
    label: "Goods on the way",
    note: "Billed, or import costs paid, but not received",
  });
  has(p.sentNotInvoiced, {
    key: "sent",
    label: "Delivered, not invoiced yet",
    note: "At what the goods cost",
  });
  has(p.equipment, { key: "equipment", label: "Equipment and deposits" });

  owes(p.suppliersOwed, {
    key: "suppliers",
    label: "You owe suppliers",
    note: "Unpaid bills",
  });
  owes(p.importCostsOwed, {
    key: "import-costs",
    label: "Import costs still to pay",
    note: "For goods already here",
  });
  owes(p.customerAdvances, {
    key: "customer-advances",
    label: "Advances from customers",
    note: "Paid before the invoice",
  });
  owes(p.invoicedNotSent, {
    key: "to-deliver",
    label: "Invoiced, no challan yet",
    note: "Goods still counted on your shelf, at cost",
  });
  add(
    -p.tax,
    {
      key: "tax",
      label: "VAT and AIT paid ahead",
      note: "More paid or kept back than your invoices charged",
    },
    {
      key: "tax",
      label: "VAT and AIT to pay",
      note: "Charged on invoices, not paid to the government yet",
    },
  );
  for (const l of p.loans)
    add(
      -l.amount,
      { key: `loan-${l.party}`, label: `Lent to ${l.party}` },
      { key: `loan-${l.party}`, label: `Loan from ${l.party}` },
    );
  return { have, owe, haveTotal: sum(have), oweTotal: sum(owe) };
}

/** What's left for the owner once everything owed is paid. */
export const worthOf = (p: Position) => {
  const s = sidesOf(p);
  return s.haveTotal - s.oweTotal;
};

/**
 * The balance sheet: `now` against what it should be from the starting position. What the
 * two don't explain is a stock or cost difference, and is shown, never hidden.
 */
export function balanceSheet(opening: Position, now: Position, g: Growth) {
  const sides = sidesOf(now);
  const worth = sides.haveTotal - sides.oweTotal;
  const startWorth = worthOf(opening);
  return {
    ...sides,
    worth,
    startWorth,
    ...g,
    difference:
      worth - (startWorth + g.ownerIn - g.ownerOut + g.profit + g.counted),
  };
}

/** Loans still open, by lender; the same name in another case is the same lender. */
export function loansOf(moves: { party: string | null; amount: number }[]) {
  const m = new Map<string, { party: string; amount: number }>();
  for (const l of moves) {
    const party = l.party?.trim() || "someone";
    const key = party.toLowerCase();
    const had = m.get(key) ?? { party, amount: 0 };
    had.amount += l.amount;
    m.set(key, had);
  }
  return [...m.values()]
    .filter((l) => l.amount)
    .sort((a, b) => b.amount - a.amount);
}
