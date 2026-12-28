// src/components/cart/use-live-basket.ts
// The basket with prices and availability re-read from the server (stored prices may be stale).
"use client";

import { useEffect, useMemo, useState } from "react";
import { getLiveItems, type LiveItem } from "@/lib/cart/actions";
import { type ListItem, refreshItems, useList } from "@/lib/cart/store";

export type BasketLine = ListItem & { live?: LiveItem };

export function useLiveBasket() {
  const items = useList("basket");
  const [live, setLive] = useState<Map<string, LiveItem>>(new Map());
  const [checked, setChecked] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  // Only refetch when the set of products changes, not on quantity changes
  const key = items
    .map((i) => i.slug)
    .sort()
    .join("|");

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getLiveItems(key.split("|"))
      .then((rows) => {
        if (cancelled) return;
        const map = new Map(rows.map((r) => [r.slug, r]));
        setLive(map);
        setChecked(`${key}#${nonce}`);
        // Keep stored prices and names fresh for the header and next visit
        refreshItems("basket", (i) => {
          const r = map.get(i.slug);
          return r && (r.price !== i.price || (r.name && r.name !== i.name))
            ? { ...i, price: r.price, name: r.name || i.name }
            : i;
        });
      })
      .catch(() => {
        if (!cancelled) setChecked(`${key}#${nonce}`); // fall back to stored prices
      });
    return () => {
      cancelled = true;
    };
  }, [key, nonce]);

  const lines: BasketLine[] = useMemo(
    () => items.map((i) => ({ ...i, live: live.get(i.slug) })),
    [items, live],
  );
  const buyable = lines.filter((l) => l.live?.buyable ?? l.price !== null);
  const subtotal = buyable.reduce(
    (sum, l) => sum + (l.live?.price ?? l.price ?? 0) * l.quantity,
    0,
  );

  return {
    lines,
    buyable,
    subtotal,
    /** Prices confirmed with the server for the current set of products. */
    verified: !key || checked === `${key}#${nonce}`,
    /** Re-read prices from the server (after the order action reports a change). */
    refresh: () => setNonce((n) => n + 1),
  };
}

export const unavailableText: Record<
  NonNullable<LiveItem["reason"]>,
  string
> = {
  removed: "No longer listed",
  "quote-only": "Now priced on request",
  "out-of-stock": "Out of stock",
};
