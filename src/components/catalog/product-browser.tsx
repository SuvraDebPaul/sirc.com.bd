// src/components/catalog/product-browser.tsx
"use client";

/**
 * Filter, search and sort a list of products entirely in the browser.
 *
 * The page hands over the whole (cached, static) list once; every click after that
 * is instant and costs no server or database work. Lists are a few hundred cards at
 * most per category, which is small once gzipped.
 */
import { PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useDeferredValue, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatCount, plural } from "@/lib/catalog/format";
import type { ProductCard as Product } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";
import { ProductGrid } from "./product-card";

const PAGE_SIZE = 24;

type Facet = "category" | "top" | "brand";

type ProductBrowserProps = {
  products: Product[];
  /** Which option lists to show, in order. */
  facets?: Facet[];
  /** Display names for top-level category slugs (needed for the "top" facet). */
  topNames?: Record<string, string>;
  /** Label for the default order ("Best match" on search results). */
  defaultSortLabel?: string;
};

const sorts = {
  recommended: "Recommended",
  "name-asc": "Name: A to Z",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
} as const;
type SortKey = keyof typeof sorts;

type Option = { value: string; label: string; count: number };

/** Distinct values with counts, most common first. */
function optionsFor(
  products: Product[],
  pick: (p: Product) => { value: string; label: string } | null,
): Option[] {
  const map = new Map<string, Option>();
  for (const p of products) {
    const o = pick(p);
    if (!o) continue;
    const hit = map.get(o.value);
    if (hit) hit.count++;
    else map.set(o.value, { ...o, count: 1 });
  }
  return [...map.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label),
  );
}

const facetTitle: Record<Facet, string> = {
  category: "Type",
  top: "Category",
  brand: "Brand",
};

export function ProductBrowser({
  products,
  facets = ["category", "brand"],
  topNames = {},
  defaultSortLabel,
}: ProductBrowserProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Record<Facet, string[]>>({
    category: [],
    top: [],
    brand: [],
  });
  const [inStock, setInStock] = useState(false);
  const [pricedOnly, setPricedOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("recommended");
  const [limit, setLimit] = useState(PAGE_SIZE);

  // Typing stays smooth on big lists: filtering runs on the deferred value
  const deferredQuery = useDeferredValue(query);

  const pickers: Record<
    Facet,
    (p: Product) => { value: string; label: string } | null
  > = {
    // Products filed on the top category itself (no sub-category) group as "General"
    category: (p) => ({
      value: p.category.slug,
      label: p.category.slug === p.topSlug ? "General" : p.category.name,
    }),
    top: (p) => ({ value: p.topSlug, label: topNames[p.topSlug] ?? p.topSlug }),
    brand: (p) =>
      p.brand ? { value: p.brand.slug, label: p.brand.name } : null,
  };

  // No manual useMemo: the React Compiler (next.config reactCompiler) memoises these
  const options = Object.fromEntries(
    facets.map((f) => [f, optionsFor(products, pickers[f])]),
  ) as Record<Facet, Option[]>;

  const results = (() => {
    const words = deferredQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const list = products.filter((p) => {
      if (inStock && p.stockStatus !== "IN_STOCK") return false;
      if (pricedOnly && p.priceMode !== "FIXED") return false;
      for (const f of facets) {
        const chosen = selected[f];
        if (chosen.length && !chosen.includes(pickers[f](p)?.value ?? ""))
          return false;
      }
      if (words.length) {
        const hay =
          `${p.name} ${p.brand?.name ?? ""} ${p.category.name}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });

    if (sort === "name-asc")
      return list.toSorted((a, b) => a.name.localeCompare(b.name));
    if (sort === "price-asc" || sort === "price-desc") {
      const dir = sort === "price-asc" ? 1 : -1;
      // Quote-only items always go last; they have no price to compare
      return list.toSorted((a, b) => {
        if (a.price == null || b.price == null) return a.price == null ? 1 : -1;
        return (a.price - b.price) * dir;
      });
    }
    return list;
  })();

  const toggle = (facet: Facet, value: string) => {
    setSelected((s) => ({
      ...s,
      [facet]: s[facet].includes(value)
        ? s[facet].filter((v) => v !== value)
        : [...s[facet], value],
    }));
    setLimit(PAGE_SIZE);
  };

  const active: { key: string; label: string; clear: () => void }[] = [
    ...facets.flatMap((f) =>
      selected[f].map((value) => ({
        key: `${f}:${value}`,
        label: options[f].find((o) => o.value === value)?.label ?? value,
        clear: () => toggle(f, value),
      })),
    ),
    ...(inStock
      ? [{ key: "stock", label: "In stock", clear: () => setInStock(false) }]
      : []),
    ...(pricedOnly
      ? [
          {
            key: "priced",
            label: "Shows price",
            clear: () => setPricedOnly(false),
          },
        ]
      : []),
  ];

  const clearAll = () => {
    setSelected({ category: [], top: [], brand: [] });
    setInStock(false);
    setPricedOnly(false);
    setQuery("");
    setLimit(PAGE_SIZE);
  };

  const panel = (
    <FilterPanel
      facets={facets}
      options={options}
      selected={selected}
      onToggle={toggle}
      inStock={inStock}
      onInStock={(v) => {
        setInStock(v);
        setLimit(PAGE_SIZE);
      }}
      pricedOnly={pricedOnly}
      onPricedOnly={(v) => {
        setPricedOnly(v);
        setLimit(PAGE_SIZE);
      }}
    />
  );

  const shown = results.slice(0, limit);

  return (
    <div className="grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:gap-10">
      {/* Desktop filters */}
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-36 max-h-[calc(100svh-10rem)] overflow-y-auto pr-3 pb-6 [scrollbar-width:none] hover:[scrollbar-width:thin]">
          {panel}
        </div>
      </aside>

      <section aria-label="Products" className="min-w-0">
        <h2 className="sr-only">Products</h2>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <label className="relative min-w-0 flex-1 basis-64">
            <span className="sr-only">Search in this list</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE_SIZE);
              }}
              placeholder="Search by name, model or brand"
              className="h-10 w-full rounded-full border bg-background pr-4 pl-10 text-sm shadow-xs outline-none transition-[box-shadow,border-color] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>

          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                className="h-10 rounded-full px-4 lg:hidden"
              >
                <SlidersHorizontal />
                Filters
                {active.length ? (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    {active.length}
                  </span>
                ) : null}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[88%] gap-0 p-0 sm:max-w-sm">
              <SheetHeader className="border-b px-5 py-4">
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>
                  {plural(results.length, "product")} match
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-5 py-4">{panel}</div>
              <div className="border-t p-4">
                <SheetClose asChild>
                  <Button className="h-11 w-full rounded-full">
                    Show {plural(results.length, "product")}
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>

          <label className="flex h-10 items-center gap-2 rounded-full border bg-background pr-2 pl-4 text-sm shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
            <span className="text-muted-foreground">Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-full cursor-pointer bg-transparent pr-1 font-medium outline-none"
            >
              {Object.entries({
                ...sorts,
                recommended: defaultSortLabel ?? sorts.recommended,
              }).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex min-h-8 flex-wrap items-center gap-2 text-sm">
          <p className="mr-1 text-muted-foreground" aria-live="polite">
            <span className="font-semibold text-foreground tabular-nums">
              {formatCount(results.length)}
            </span>{" "}
            {results.length === 1 ? "product" : "products"}
          </p>
          {active.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={a.clear}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-1 pr-2 pl-3 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
            >
              {a.label}
              <X className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
          {active.length > 1 ? (
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Clear all
            </button>
          ) : null}
        </div>

        <div className="mt-4">
          {shown.length ? (
            <ProductGrid products={shown} />
          ) : (
            <EmptyState onReset={clearAll} />
          )}
        </div>

        {results.length > limit ? (
          <div className="mt-10 flex flex-col items-center gap-3">
            <p className="text-sm text-muted-foreground">
              Showing {formatCount(shown.length)} of{" "}
              {formatCount(results.length)}
            </p>
            <div className="h-1 w-48 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${(shown.length / results.length) * 100}%` }}
              />
            </div>
            <Button
              variant="outline"
              className="mt-2 h-11 rounded-full px-8"
              onClick={() => setLimit((n) => n + PAGE_SIZE)}
            >
              Load more products
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ panel */

type FilterPanelProps = {
  facets: Facet[];
  options: Record<Facet, Option[]>;
  selected: Record<Facet, string[]>;
  onToggle: (facet: Facet, value: string) => void;
  inStock: boolean;
  onInStock: (v: boolean) => void;
  pricedOnly: boolean;
  onPricedOnly: (v: boolean) => void;
};

function FilterPanel({
  facets,
  options,
  selected,
  onToggle,
  inStock,
  onInStock,
  pricedOnly,
  onPricedOnly,
}: FilterPanelProps) {
  return (
    <div className="divide-y">
      <FilterGroup title="Availability">
        <CheckRow
          checked={inStock}
          onChange={onInStock}
          label="In stock only"
        />
        <CheckRow
          checked={pricedOnly}
          onChange={onPricedOnly}
          label="Shows price"
        />
      </FilterGroup>
      {facets.map((f) =>
        options[f].length > 1 ? (
          <FilterGroup key={f} title={facetTitle[f]}>
            <OptionList
              options={options[f]}
              selected={selected[f]}
              onToggle={(v) => onToggle(f, v)}
            />
          </FilterGroup>
        ) : null,
      )}
    </div>
  );
}

function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="py-5 first:pt-0">
      {/* Floated: a plain legend sits on the dividing line, above the padding */}
      <legend className="float-left mb-3 w-full text-xs font-semibold tracking-wider text-foreground uppercase">
        {title}
      </legend>
      <div className="clear-both space-y-0.5">{children}</div>
    </fieldset>
  );
}

const VISIBLE_OPTIONS = 8;

function OptionList({
  options,
  selected,
  onToggle,
}: {
  options: Option[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? options : options.slice(0, VISIBLE_OPTIONS);
  return (
    <>
      {visible.map((o) => (
        <CheckRow
          key={o.value}
          checked={selected.includes(o.value)}
          onChange={() => onToggle(o.value)}
          label={o.label}
          count={o.count}
        />
      ))}
      {options.length > VISIBLE_OPTIONS ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 px-2 text-xs font-semibold text-primary hover:underline"
        >
          {expanded ? "Show less" : `Show all ${options.length}`}
        </button>
      ) : null}
    </>
  );
}

function CheckRow({
  checked,
  onChange,
  label,
  count,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  count?: number;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted",
        checked && "font-medium text-foreground",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 cursor-pointer rounded accent-primary"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count != null ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatCount(count)}
        </span>
      ) : null}
    </label>
  );
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <PackageSearch className="size-7" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-heading text-lg font-semibold">
        No matching products
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Try removing a filter, or tell us the model you need and we&apos;ll
        source it.
      </p>
      <Button variant="outline" className="mt-5 rounded-full" onClick={onReset}>
        Clear filters
      </Button>
    </div>
  );
}
