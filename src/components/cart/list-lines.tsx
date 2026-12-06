// src/components/cart/list-lines.tsx
// Rows for the basket and the quote list: photo, name, quantity stepper, remove.
"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ProductImage } from "@/components/catalog/product-image";
import {
  type ListItem,
  type ListKind,
  MAX_QUANTITY,
  removeItem,
  setQuantity,
} from "@/lib/cart/store";

export function ListLines({
  kind,
  items,
  renderMeta,
  renderEnd,
}: {
  kind: ListKind;
  items: ListItem[];
  /** Extra line under the name (price, availability…). */
  renderMeta?: (item: ListItem) => ReactNode;
  /** Right-hand column (line total). */
  renderEnd?: (item: ListItem) => ReactNode;
}) {
  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {items.map((item) => (
        <li key={item.slug} className="flex gap-4 p-4 sm:p-5">
          <Link
            href={`/product/${item.slug}`}
            className="w-20 shrink-0 overflow-hidden rounded-xl border bg-background sm:w-24"
            tabIndex={-1}
            aria-hidden="true"
          >
            <ProductImage
              src={item.image}
              alt=""
              categorySlug={item.topSlug}
              brand={item.brand}
              sizes="96px"
              className="aspect-square"
            />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              {item.brand ? (
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                  {item.brand}
                </p>
              ) : null}
              <Link
                href={`/product/${item.slug}`}
                className="line-clamp-2 font-medium leading-snug hover:text-primary"
              >
                {item.name}
              </Link>
              {renderMeta ? (
                <div className="mt-1 text-sm">{renderMeta(item)}</div>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
              {renderEnd ? renderEnd(item) : null}
              <div className="flex items-center gap-2">
                <Stepper kind={kind} item={item} />
                <button
                  type="button"
                  onClick={() => removeItem(kind, item.slug)}
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Stepper({ kind, item }: { kind: ListKind; item: ListItem }) {
  const btn =
    "grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40";
  return (
    <div className="flex items-center rounded-full border bg-background p-0.5">
      <button
        type="button"
        className={btn}
        disabled={item.quantity <= 1}
        onClick={() => setQuantity(kind, item.slug, item.quantity - 1)}
        aria-label={`One fewer ${item.name}`}
      >
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QUANTITY}
        value={item.quantity}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (n >= 1) setQuantity(kind, item.slug, n);
        }}
        aria-label={`Quantity of ${item.name}`}
        className="w-10 [appearance:textfield] bg-transparent text-center text-sm font-semibold tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        className={btn}
        disabled={item.quantity >= MAX_QUANTITY}
        onClick={() => setQuantity(kind, item.slug, item.quantity + 1)}
        aria-label={`One more ${item.name}`}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

/** Shown while the list loads from the browser (first paint and hydration). */
export function ListSkeleton() {
  return (
    <div className="divide-y rounded-2xl border bg-card" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="flex gap-4 p-5">
          <div className="size-24 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3 w-20 animate-pulse rounded bg-muted" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Empty list: what it's for and where to go next. */
export function EmptyList({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary [&_svg]:size-7">
        {icon}
      </span>
      <h2 className="mt-4 font-heading text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
