// src/components/admin/catalogue/product-list.tsx
// The cards and lines of the products page. They only draw what they're given.
import { ExternalLink, Package } from "lucide-react";
import Link from "next/link";
import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineGap,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import type {
  getProductFigures,
  listProducts,
  ProductNeed,
  ProductShow,
} from "@/lib/admin/catalogue/products";
import { PRODUCT_SORTS } from "@/lib/admin/catalogue/products";
import { stockStatusName, type toneClass } from "@/lib/admin/shared/labels";
import { formatPrice } from "@/lib/catalog/format";
import { dhakaToday } from "@/lib/dates";
import { DEFAULT_ORIGIN } from "@/lib/documents/text";
import { ProductMenu } from "./product-menu";

const num = (n: number) => n.toLocaleString("en-US");

export function ProductFigures({
  f,
  show,
  need,
}: {
  f: Awaited<ReturnType<typeof getProductFigures>>;
  /** What the list is showing. */
  show?: ProductShow;
  need?: ProductNeed;
}) {
  const { ACTIVE, DRAFT, ARCHIVED } = f.counts;
  return (
    <FigureRow>
      <SplitCard
        label="On the website"
        count={ACTIVE}
        figure={num(ACTIVE)}
        what={[
          ACTIVE === 1 ? "product" : "products",
          DRAFT && `${num(DRAFT)} in drafts`,
          ARCHIVED && `${num(ARCHIVED)} archived`,
        ]
          .filter(Boolean)
          .join(", ")}
        parts={[
          {
            n: f.priced,
            show: num(f.priced),
            text: "with a price",
            colour: "bg-[#f47230]",
          },
          {
            n: ACTIVE - f.priced,
            show: num(ACTIVE - f.priced),
            text: "price on request",
            colour: "bg-white/55",
          },
        ]}
      />
      <FigureLink
        href="/admin/products?status=ACTIVE&show=out"
        current={show === "out"}
        label="Out of stock"
        value={num(f.out)}
        empty={!f.out}
      >
        {f.out ? "Shown that way on the website" : "Everything can be ordered"}
      </FigureLink>
      <FigureLink
        href="/admin/products?need=upload"
        current={need === "upload"}
        label="Without your own photo"
        value={num(f.noUpload)}
        empty={!f.noUpload}
      >
        {!f.noUpload
          ? "All have one"
          : f.noPhoto
            ? `${num(f.noPhoto)} ${f.noPhoto === 1 ? "has" : "have"} no photo at all`
            : "Linked photos don't print"}
      </FigureLink>
      <FigureLink
        href="/admin/products?need=country"
        current={need === "country"}
        label="Without a country of origin"
        value={num(f.noCountry)}
        empty={!f.noCountry}
      >
        {f.noCountry
          ? `Quotations print “${DEFAULT_ORIGIN}” for these`
          : "All filled in"}
      </FigureLink>
    </FigureRow>
  );
}

type List = Awaited<ReturnType<typeof listProducts>>;
type Product = List["rows"][number];

/** Under the day they changed, or in one list when sorted another way. */
export function ProductLines({
  rows,
  sort,
  today,
}: Pick<List, "rows" | "sort"> & { today: string }) {
  const line = (p: Product) => <ProductLine key={p.id} p={p} />;
  if (sort === "changed")
    return (
      <DayGroups rows={rows} day={(p) => dhakaToday(p.updatedAt)} today={today}>
        {line}
      </DayGroups>
    );
  return (
    <div className="@container border-t border-border/60">
      <LineGroup title={PRODUCT_SORTS[sort].label}>{rows.map(line)}</LineGroup>
    </div>
  );
}

const stockTone = {
  IN_STOCK: "green",
  ON_ORDER: "blue",
  OUT_OF_STOCK: "red",
} as const;

/** Its availability, or why it isn't on the website. */
function state(p: Product): { label: string; tone: keyof typeof toneClass } {
  if (p.status === "DRAFT") return { label: "Draft", tone: "amber" };
  if (p.status === "ARCHIVED") return { label: "Archived", tone: "gray" };
  return {
    label: stockStatusName[p.stockStatus],
    tone: stockTone[p.stockStatus],
  };
}

function step(p: Product) {
  const href = `/admin/products/${p.id}`;
  if (p.status === "DRAFT") return { href, label: "Finish draft" };
  if (p.status === "ARCHIVED") return { href, label: "Open product" };
  return {
    href: `/admin/quotations/new?product=${p.id}`,
    label: "Make quotation",
  };
}

const times = (n: number) =>
  n === 1 ? "once" : n === 2 ? "twice" : `${num(n)} times`;

function ProductLine({ p }: { p: Product }) {
  const { quotationItems: quoted, invoiceItems: sold } = p._count;
  const priced = p.priceMode === "FIXED" && p.price;
  const missing = [
    !p.images.length && "photo",
    !p.brand && "brand",
    p.priceMode === "FIXED" && !p.price && "price",
  ].filter(Boolean);
  return (
    <ListLine
      href={`/admin/products/${p.id}`}
      title={p.name}
      image={p.images[0]?.url}
      {...state(p)}
      detail={[
        p.brand,
        p.model && `Model ${p.model}`,
        p.sku && `SKU ${p.sku}`,
        p.category.name,
      ]
        .filter(Boolean)
        .join(" · ")}
      about={[
        quoted && `quoted ${times(quoted)}`,
        sold && `invoiced ${times(sold)}`,
      ]
        .filter(Boolean)
        .join(", ")
        .replace(/^./, (c) => c.toUpperCase())}
      note={missing.length ? `No ${missing.join(" or ")} yet` : null}
      amount={priced ? formatPrice(priced) : null}
      when={
        !priced ? (
          "Price on request"
        ) : p.compareAtPrice ? (
          <s>{formatPrice(p.compareAtPrice)}</s>
        ) : null
      }
    >
      <LineStep {...step(p)} title={p.name} />
      {p.status === "ACTIVE" ? (
        <a
          href={`/product/${p.slug}`}
          target="_blank"
          rel="noopener"
          className={lineAction}
          title="See it on the website"
          aria-label={`See ${p.name} on the website`}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : (
        <LineGap />
      )}
      <Link
        href={`/admin/stock/${p.id}`}
        className={lineAction}
        title="Stock on the shelf"
        aria-label={`Stock of ${p.name}`}
      >
        <Package className="size-4" aria-hidden="true" />
      </Link>
      <ProductMenu
        id={p.id}
        name={p.name}
        status={p.status}
        stock={p.stockStatus}
      />
    </ListLine>
  );
}
