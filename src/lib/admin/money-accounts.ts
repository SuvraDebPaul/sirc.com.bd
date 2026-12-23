// src/lib/admin/money-accounts.ts
// Where money comes in and goes out (cash in hand, banks, bKash): read side.
import "server-only";
import { prisma } from "@/lib/prisma";
import type { MoneyAccountKind } from "../../../generated/prisma/enums";

export type MoneyAccountRow = {
  id: string;
  name: string;
  kind: MoneyAccountKind;
  details: string | null;
  isActive: boolean;
  /** Payments, expenses, transfers and other movements (used accounts can't be deleted). */
  used: number;
};

export async function listMoneyAccounts(): Promise<MoneyAccountRow[]> {
  const rows = await prisma.moneyAccount.findMany({
    orderBy: [{ isActive: "desc" }, { position: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      kind: true,
      details: true,
      isActive: true,
      _count: {
        select: {
          payments: true,
          supplierPayments: true,
          refunds: true,
          expenses: true,
          movesIn: true,
          movesOut: true,
        },
      },
    },
  });
  return rows.map(({ _count, ...r }) => ({
    ...r,
    used: Object.values(_count).reduce((a, b) => a + b, 0),
  }));
}

/** Active accounts, for recording money in or out. */
export const activeMoneyAccounts = () =>
  prisma.moneyAccount.findMany({
    where: { isActive: true },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, kind: true },
  });
