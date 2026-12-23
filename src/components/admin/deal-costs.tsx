// src/components/admin/deal-costs.tsx
// On a sales order: what was bought and spent for it (all staff), and what the deal earns
// (admins only; the figures aren't even loaded for anyone else). Server components.
import { ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import Link from "next/link";
import { expensesForOrder } from "@/lib/admin/expenses";
import { purchaseStatusName } from "@/lib/admin/labels";
import { dealProfit } from "@/lib/admin/purchase-costs";
import { purchasesForOrder } from "@/lib/admin/purchases";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";
import { btn } from "./styles";
import { Panel, StatusBadge } from "./ui";

export async function DealCostsPanel({
  orderId,
  cancelled,
}: {
  orderId: string;
  cancelled: boolean;
}) {
  const [{ purchases, left }, expenses] = await Promise.all([
    purchasesForOrder(orderId),
    expensesForOrder(orderId),
  ]);
  if (cancelled && !purchases.length && !expenses.length) return null;
  return (
    <Panel
      id="costs"
      title="Buying and expenses"
      icon={ShoppingCart}
      className="print:hidden"
      description={
        left && !cancelled
          ? `${left} unit${left === 1 ? "" : "s"} not on a purchase (skip if they come from stock)`
          : undefined
      }
    >
      {purchases.length || expenses.length ? (
        <ul className="-mt-2 mb-4 divide-y">
          {purchases.map((p) => (
            <li
              key={p.id}
              className="relative flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <Link
                  href={`/admin/purchases/${p.id}`}
                  className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                >
                  {p.number}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {p.units} {p.units === 1 ? "unit" : "units"} from{" "}
                  {p.supplier.name}
                  {p.status === "ORDERED" && p.expectedDate
                    ? ` · expected ${formatDay(p.expectedDate)}`
                    : ""}
                </p>
              </div>
              <StatusBadge
                status={p.status}
                label={purchaseStatusName[p.status]}
              />
            </li>
          ))}
          {expenses.map((e) => (
            <li
              key={e.id}
              className="relative flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <Link
                  href={`/admin/expenses/${e.id}`}
                  className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                >
                  {e.category}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {[formatDay(e.date), e.payee].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className="shrink-0 font-medium tabular-nums">
                {formatPrice(e.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {cancelled ? null : (
        <div className="flex flex-wrap gap-2">
          {left ? (
            <Link
              href={`/admin/purchases/new?order=${orderId}`}
              className={btn}
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              {purchases.length ? "Buy the rest" : "Buy items"}
            </Link>
          ) : null}
          <Link href={`/admin/expenses/new?order=${orderId}`} className={btn}>
            <Wallet className="size-4" aria-hidden="true" />
            Add expense
          </Link>
        </div>
      )}
    </Panel>
  );
}

export async function DealProfitPanel({ orderId }: { orderId: string }) {
  const staff = await requireStaff();
  if (staff.role !== "ADMIN") return null;
  const p = await dealProfit(orderId);
  if (!p) return null;
  const row = (label: string, value: number, minus?: boolean) => (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">
        {minus && value ? "−" : ""}
        {formatPrice(value)}
      </dd>
    </div>
  );
  const missing = p.lines.filter((l) => l.unknown > 0);
  const fromStock = p.lines.some((l) => l.fromStock > 0);
  return (
    <Panel
      title="Profit"
      icon={TrendingUp}
      className="print:hidden"
      description="Only admins see this."
    >
      <dl className="space-y-1.5 text-sm">
        {p.credited ? (
          <>
            {row("Invoiced, without VAT and AIT", p.revenue + p.credited)}
            {row("Credit notes", p.credited, true)}
          </>
        ) : (
          row("Sale, without VAT and AIT", p.revenue)
        )}
        {row(
          p.returned
            ? "What the items cost, less returns"
            : "What the items cost",
          p.goods,
          true,
        )}
        {row("Expenses on this deal", p.expenses, true)}
        <div className="flex items-baseline justify-between gap-4 border-t pt-2">
          <dt className="font-semibold">
            {missing.length ? "Profit so far" : "Profit"}
          </dt>
          <dd
            className={cn(
              "font-heading text-xl font-semibold tabular-nums",
              p.profit < 0 ? "text-destructive" : "text-emerald-700",
            )}
          >
            {p.profit < 0 ? "−" : ""}
            {formatPrice(Math.abs(p.profit))}
            {p.margin !== null ? (
              <span className="ml-2 text-sm font-medium text-muted-foreground">
                {p.margin.toFixed(1)}%
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      {missing.length ? (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <p className="font-semibold">
            The profit looks too high: no cost is known yet for
          </p>
          <ul className="mt-1 list-disc pl-4">
            {missing.slice(0, 5).map((l) => (
              <li key={l.id}>
                {l.unknown} × {l.name}
              </li>
            ))}
            {missing.length > 5 ? <li>and {missing.length - 5} more</li> : null}
          </ul>
        </div>
      ) : null}
      {fromStock ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Units not bought for this deal count at the average cost of that
          product in stock (purchases for stock and opening stock).
        </p>
      ) : null}
    </Panel>
  );
}
