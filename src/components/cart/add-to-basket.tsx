// src/components/cart/add-to-basket.tsx
// One tap adds one unit; once it's in, the button leads to the basket.
"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { addItem, type ListItem, useList } from "@/lib/cart/store";

export function AddToBasket({ item }: { item: Omit<ListItem, "quantity"> }) {
  const inBasket = useList("basket").some((i) => i.slug === item.slug);
  const look = "h-9 rounded-full px-4";
  return inBasket ? (
    <Button asChild size="sm" className={look}>
      <Link href="/basket" prefetch={false}>
        View basket
      </Link>
    </Button>
  ) : (
    <Button
      type="button"
      size="sm"
      className={look}
      onClick={() => addItem("basket", item)}
    >
      Add to basket
    </Button>
  );
}
