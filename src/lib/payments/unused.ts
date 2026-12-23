// src/lib/payments/unused.ts
// What's left of a payment as an advance, for customers' and suppliers' payments alike.

const sum = (rows: { amount: unknown }[]) =>
  rows.reduce((n, r) => n + Number(r.amount), 0);

/** Not applied to a document and not paid back, in the payment's currency. */
export const unusedOf = (p: {
  amount: unknown;
  allocations: { amount: unknown }[];
  refunds: { amount: unknown }[];
}) =>
  Math.round((Number(p.amount) - sum(p.allocations) - sum(p.refunds)) * 100) /
  100;
