// src/components/admin/stock/stock-parts.tsx
// Server components for the Stock pages: where one unit is, and the warning box.
import Link from "next/link";
import { Pill } from "@/components/admin/shared/page/badges";
import type { StockUnit, UnitState } from "@/lib/admin/stock/stock";
import { dayOf, dhakaToday, formatDay } from "@/lib/dates";

const stateTone: Record<
  UnitState,
  { label: string; tone: "green" | "blue" | "violet" | "gray" | "amber" }
> = {
  SHELF: { label: "In stock", tone: "green" },
  PICKED: { label: "Picked", tone: "amber" },
  OUT: { label: "Delivered", tone: "blue" },
  REMOVED: { label: "Taken out", tone: "gray" },
  EXPECTED: { label: "Not received", tone: "violet" },
};

export const UnitBadge = ({ state }: { state: UnitState }) => (
  <Pill tone={stateTone[state].tone}>{stateTone[state].label}</Pill>
);

const link = "font-medium text-primary tabular-nums hover:underline";

/** Where a unit came from, where it went, and until when it's under warranty. */
export function UnitTrail({ unit: u }: { unit: StockUnit }) {
  const today = dhakaToday();
  // What the certificate says goes before the product's usual period
  const until = u.certificate?.endDate ?? u.warrantyUntil;
  return (
    <div className="space-y-0.5 text-[13px] text-muted-foreground">
      {u.purchase ? (
        <p>
          Bought on{" "}
          <Link href={`/admin/purchases/${u.purchase.id}`} className={link}>
            {u.purchase.number}
          </Link>{" "}
          from {u.purchase.supplier.name}
          {u.purchase.receivedDate
            ? `, received ${formatDay(u.purchase.receivedDate)}`
            : ""}
        </p>
      ) : null}
      {u.added ? (
        <p>
          {u.added.reason}, {formatDay(u.added.date)}
        </p>
      ) : null}
      {u.delivery ? (
        <p>
          {u.state === "PICKED" ? "For" : "Sent to"}{" "}
          {u.delivery.company || u.delivery.name} on{" "}
          <Link href={`/admin/deliveries/${u.delivery.id}`} className={link}>
            {u.delivery.number}
          </Link>
          {u.delivery.deliveredAt
            ? `, delivered ${formatDay(u.delivery.deliveredAt)}`
            : ""}
        </p>
      ) : null}
      {u.removed ? (
        <p>
          {u.removed.reason}, {formatDay(u.removed.date)}
        </p>
      ) : null}
      {until ? (
        <p className="font-medium text-foreground">
          {dayOf(until) < today ? "Warranty ended" : "Under warranty until"}{" "}
          {formatDay(until)}
          {u.certificate ? (
            <>
              {" · "}
              <Link
                href={`/admin/warranties/${u.certificate.id}`}
                className={link}
              >
                {u.certificate.number}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {!u.purchase && !u.added ? (
        <p>No purchase or count recorded for it.</p>
      ) : null}
    </div>
  );
}

export function StockNotice({
  title,
  items,
  children,
}: {
  title: string;
  items: string[];
  children?: React.ReactNode;
}) {
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {children}
    </div>
  );
}
