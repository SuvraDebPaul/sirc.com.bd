// src/lib/cart/store.ts
// The basket and the quote list live in the visitor's browser (localStorage): no account,
// no cookies, no database writes until they actually order or ask for a quote.
// Prices stored here are only for display; the server re-reads them before an order is saved.
"use client";

import { useSyncExternalStore } from "react";
import { MAX_LINES, MAX_QUANTITY } from "./limits";

export type ListKind = "basket" | "quote";

export type ListItem = {
  slug: string;
  name: string;
  brand: string | null;
  image: string | null;
  /** Top-level category slug, for the placeholder image. */
  topSlug: string;
  /** Price when added (basket only); refreshed from the server on the basket page. */
  price: number | null;
  quantity: number;
};

export { MAX_LINES, MAX_QUANTITY };

const KEYS: Record<ListKind, string> = {
  basket: "sirc:basket:v1",
  quote: "sirc:quote:v1",
};
const EMPTY: ListItem[] = [];

/* ----------------------------------------------------------------- storage */

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; items: ListItem[] }>();

function read(kind: ListKind): ListItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEYS[kind]);
  } catch {
    return EMPTY; // storage blocked (private mode, policies)
  }
  const hit = cache.get(kind);
  if (hit && hit.raw === raw) return hit.items; // same reference = no re-render
  let items = EMPTY;
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(parsed))
      items = parsed.filter(isItem).slice(0, MAX_LINES);
  } catch {
    items = EMPTY;
  }
  cache.set(kind, { raw, items });
  return items;
}

function isItem(v: unknown): v is ListItem {
  const i = v as ListItem;
  return (
    typeof i?.slug === "string" &&
    typeof i.name === "string" &&
    Number.isInteger(i.quantity) &&
    i.quantity > 0
  );
}

function write(kind: ListKind, items: ListItem[]) {
  try {
    localStorage.setItem(KEYS[kind], JSON.stringify(items));
  } catch {
    // Quota or privacy mode: the list just won't persist
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep other open tabs in step
  const onStorage = (e: StorageEvent) => {
    if (!e.key || Object.values(KEYS).includes(e.key)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const clampQty = (n: number) =>
  Math.min(MAX_QUANTITY, Math.max(1, Math.floor(n) || 1));

/* --------------------------------------------------------------------- api */

/** Adds (or tops up) a product. Returns false when the list is full. */
export function addItem(
  kind: ListKind,
  item: Omit<ListItem, "quantity">,
  quantity = 1,
): boolean {
  const items = read(kind);
  const existing = items.find((i) => i.slug === item.slug);
  if (!existing && items.length >= MAX_LINES) return false;
  write(
    kind,
    existing
      ? items.map((i) =>
          i.slug === item.slug
            ? { ...i, ...item, quantity: clampQty(i.quantity + quantity) }
            : i,
        )
      : [...items, { ...item, quantity: clampQty(quantity) }],
  );
  return true;
}

export function setQuantity(kind: ListKind, slug: string, quantity: number) {
  write(
    kind,
    read(kind).map((i) =>
      i.slug === slug ? { ...i, quantity: clampQty(quantity) } : i,
    ),
  );
}

export function removeItem(kind: ListKind, slug: string) {
  write(
    kind,
    read(kind).filter((i) => i.slug !== slug),
  );
}

/** Replaces stored details (e.g. fresh prices) without touching quantities. */
export function refreshItems(
  kind: ListKind,
  update: (item: ListItem) => ListItem,
) {
  write(kind, read(kind).map(update));
}

export function clearList(kind: ListKind) {
  write(kind, []);
}

/* ------------------------------------------------------------------- hooks */

export function useList(kind: ListKind): ListItem[] {
  return useSyncExternalStore(
    subscribe,
    () => read(kind),
    () => EMPTY,
  );
}

/** Basket: total units. Quote list: number of products. */
export function useListCount(kind: ListKind): number {
  const items = useList(kind);
  return kind === "basket"
    ? items.reduce((n, i) => n + i.quantity, 0)
    : items.length;
}

const noop = () => () => {};
/** False during server render and hydration, true after: avoids flashing "empty" lists. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
