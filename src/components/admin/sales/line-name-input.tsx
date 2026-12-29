// src/components/admin/sales/line-name-input.tsx
// The name box of a line on a lead, quotation, invoice or purchase: search the catalogue and
// pick a product, or type any item.
"use client";

import { Loader2, PackageSearch, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { input } from "@/components/admin/shared/styles";
import { Thumb } from "@/components/admin/shared/thumb";
import { searchProductsForQuote } from "@/lib/admin/sales/quotation-actions";
import { formatPrice } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import type { QuoteProductHit } from "@/lib/quotations/form";
import { cn } from "@/lib/utils";

/** Catalogue matches for what's typed; with nothing typed, the products quoted recently. */
function useProductHits(term: string, enabled: boolean) {
  const [hits, setHits] = useState<QuoteProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const latest = useRef("");
  useEffect(() => {
    const q = term.trim();
    latest.current = q;
    // One letter is too little to search
    if (q.length === 1 || !enabled) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const found = await searchProductsForQuote(q);
          if (latest.current !== q) return; // a newer search is on its way
          setHits(found);
        } catch {
          if (latest.current === q) setHits([]);
        }
        if (latest.current === q) setLoading(false);
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [term, enabled]);
  return { hits, loading };
}

function ProductResults({
  id,
  hits,
  loading,
  typed,
  active,
  setActive,
  onPick,
}: {
  id: string;
  hits: QuoteProductHit[];
  loading: boolean;
  typed: string;
  active: number;
  setActive: (i: number) => void;
  onPick: (p: QuoteProductHit) => void;
}) {
  return (
    <div
      id={id}
      role="listbox"
      className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-96 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl"
    >
      {!typed && hits.length ? (
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Recently quoted
        </p>
      ) : null}
      {hits.length ? (
        hits.map((h, i) => (
          <button
            key={h.id}
            type="button"
            role="option"
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            // Keep focus in the name box so the list doesn't close before the click lands
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(h)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
              i === active && "bg-primary/[0.06]",
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-white">
              {h.imageUrl ? (
                <Thumb
                  src={h.imageUrl}
                  width={80}
                  className="size-full object-contain"
                />
              ) : (
                <PackageSearch
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{h.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {caps(
                  [h.brand, h.model, h.sku && `SKU ${h.sku}`]
                    .filter(Boolean)
                    .join(" · "),
                ) || " "}
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
              {h.price ? `Rate ${formatPrice(h.price)}` : "On request"}
            </span>
          </button>
        ))
      ) : loading ? (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</p>
      ) : (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">
          No product matches. Keep typing to use it as a custom line.
        </p>
      )}
    </div>
  );
}

/**
 * The line's item name, Zoho style: type to search the catalogue and pick a product (its
 * picture, highlights, what it includes, model, brand, origin and price fill in), or just type
 * a name for something not in the catalogue.
 */
export function LineNameInput({
  index,
  value,
  linked,
  onText,
  onPick,
}: {
  index: number;
  value: string;
  /** Already a catalogue product: don't pop the list up just for clicking in. */
  linked: boolean;
  onText: (name: string) => void;
  onPick: (p: QuoteProductHit) => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState(linked ? null : value);
  const [active, setActive] = useState(0);
  const term = searchText ?? "";
  const { hits, loading } = useProductHits(term, open);
  const typed = term.trim();
  const showList =
    open && (typed.length >= 2 || (!typed && (hits.length > 0 || loading)));
  const listId = `${uid}-products`;
  const pick = (p: QuoteProductHit) => {
    onPick(p);
    setSearchText(null);
    setOpen(false);
  };
  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={`Line ${index + 1} item: type to search the catalogue`}
        value={value}
        maxLength={200}
        autoComplete="off"
        placeholder="Type or click to select a product, or type any item name"
        onChange={(e) => {
          onText(e.target.value);
          setSearchText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          if (!linked) {
            setSearchText(value);
            setOpen(true);
          }
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(Math.min(active + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive(Math.max(active - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (hits[active]) pick(hits[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cn(input, "pr-9 font-medium")}
      />
      {loading && open ? (
        <Loader2
          className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      ) : (
        <Search
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      {showList ? (
        <ProductResults
          id={listId}
          hits={hits}
          loading={loading}
          typed={typed}
          active={active}
          setActive={setActive}
          onPick={pick}
        />
      ) : null}
    </div>
  );
}
