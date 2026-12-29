// src/components/admin/stock/stock-list.tsx
// The cards and lines of the stock page. They only draw what they're given.
import { PencilLine } from "lucide-react";
import Link from "next/link";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import type { listStock, StockUnit } from "@/lib/admin/stock/stock";
import { formatPrice } from "@/lib/catalog/format";
import { available, stockState } from "@/lib/stock/stock";
import { plural } from "@/lib/todo/todo";
import { UnitBadge, UnitTrail } from "./stock-parts";

type Stock = Awaited<ReturnType<typeof listStock>>;

const num = (n: number) => n.toLocaleString("en-US");

export function StockFigures({ s }: { s: Stock }) {
  const { counts, value } = s;
  const products = (n: number) => plural(n, "product");
  return (
    <FigureRow>
      <SplitCard
        label="Products in stock"
        count={counts.IN}
        what={`${num(s.units)} ${s.units === 1 ? "unit" : "units"}`}
        parts={[
          {
            n: counts.IN - s.allPromised,
            text: "free to sell",
            colour: "bg-white/55",
          },
          {
            n: s.allPromised,
            text: "all promised to customers",
            colour: "bg-[#f47230]",
          },
        ]}
      />
      {value ? (
        <FigureLink
          href="/admin/stock?status=IN"
          current={s.view === "IN"}
          label="Stock value"
          value={formatPrice(value.taka)}
          empty={!value.taka}
        >
          {value.uncosted
            ? `${products(value.uncosted)} without a cost yet`
            : "At average cost"}
        </FigureLink>
      ) : (
        <FigureLink
          href="/admin/stock?status=WAY"
          current={s.view === "WAY"}
          label="On the way"
          value={num(s.incoming)}
          empty={!s.incoming}
        >
          {s.incoming ? `Units of ${products(counts.WAY)}` : "Nothing on order"}
        </FigureLink>
      )}
      <FigureLink
        href="/admin/stock?status=LOW"
        current={s.view === "LOW"}
        label="Running low"
        value={counts.LOW}
        empty={!counts.LOW}
      >
        {counts.LOW ? "At or below their warning level" : "Nothing to buy"}
      </FigureLink>
      <FigureLink
        href="/admin/stock?status=FIX"
        current={s.view === "FIX"}
        label="Needs fixing"
        value={counts.FIX}
        empty={!counts.FIX}
      >
        {counts.FIX
          ? "Below zero, or serial numbers missing"
          : "The records are right"}
      </FigureLink>
    </FigureRow>
  );
}

type Product = Stock["rows"][number];

function step(p: Product) {
  const href = `/admin/stock/${p.id}`;
  if (p.problems.length) return { href, label: "Fix stock" };
  // What's already on order may be enough
  if (p.low && !p.level.incoming)
    return { href: `/admin/purchases/new?product=${p.id}`, label: "Buy more" };
  if (!p.level.counted && !p.level.incoming)
    return { href: `${href}#count`, label: "Enter stock" };
  return { href, label: "Open stock" };
}

export const StockLines = ({
  rows,
  title,
}: {
  rows: Product[];
  title: string;
}) => (
  <div className="@container border-t border-border/60">
    <LineGroup title={title}>
      {rows.map((p) => {
        const { level } = p;
        const free = available(level);
        return (
          <ListLine
            key={p.id}
            href={`/admin/stock/${p.id}`}
            title={p.name}
            image={p.image}
            {...stockState(p)}
            detail={[p.detail, p.serials && "serial numbers"]
              .filter(Boolean)
              .join(" · ")}
            about={[
              level.promised && `${num(level.promised)} promised on orders`,
              level.incoming && `${num(level.incoming)} on the way`,
              p.low && `warning at ${num(p.reorderLevel ?? 0)}`,
            ]
              .filter(Boolean)
              .join(", ")
              .replace(/^./, (c) => c.toUpperCase())}
            note={p.problems.join(" ") || null}
            amount={level.counted ? `${num(level.onHand)} in stock` : null}
            when={
              level.counted
                ? free < 0
                  ? `${num(-free)} short`
                  : `${num(free)} free to sell`
                : "Not counted"
            }
          >
            <LineStep {...step(p)} title={p.name} />
            <Link
              href={`/admin/products/${p.id}`}
              className={lineAction}
              title="Edit the product"
              aria-label={`Edit ${p.name}`}
            >
              <PencilLine className="size-4" aria-hidden="true" />
            </Link>
          </ListLine>
        );
      })}
    </LineGroup>
  </div>
);

/** Single units found by their serial number. */
export const SerialLines = ({ units }: { units: StockUnit[] }) => (
  <div className="border-t border-border/60">
    <LineGroup title="Serial numbers">
      {units.map((u) => (
        <li
          key={`${u.product.id ?? u.product.name}-${u.serial}-${u.delivery?.id}`}
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-[#f9f7f7]"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold break-all tabular-nums">
              {u.serial}
            </p>
            {u.product.id ? (
              <Link
                href={`/admin/stock/${u.product.id}`}
                className="text-[13px] hover:text-primary hover:underline"
              >
                {u.product.name}
              </Link>
            ) : (
              <p className="text-[13px]">{u.product.name}</p>
            )}
            <div className="mt-1">
              <UnitTrail unit={u} />
            </div>
          </div>
          <UnitBadge state={u.state} />
        </li>
      ))}
    </LineGroup>
  </div>
);
