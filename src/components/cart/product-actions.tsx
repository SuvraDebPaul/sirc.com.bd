// src/components/cart/product-actions.tsx
// Buy-box buttons on the product page: basket (priced items), quote list (all items), WhatsApp.
"use client";

import {
  Check,
  FileText,
  ListPlus,
  Minus,
  Plus,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import {
  addItem,
  type ListItem,
  MAX_QUANTITY,
  useList,
} from "@/lib/cart/store";

type Props = {
  item: Omit<ListItem, "quantity">;
  /** Fixed price and in stock: can go in the basket. */
  buyable: boolean;
  outOfStock: boolean;
  quoteHref: string;
  whatsappHref: string;
};

const big = "h-12 rounded-full text-[15px]";

export function ProductActions({
  item,
  buyable,
  outOfStock,
  quoteHref,
  whatsappHref,
}: Props) {
  const [qty, setQty] = useState(1);
  const [notice, setNotice] = useState<{
    text: string;
    list: "basket" | "quote";
  } | null>(null);
  const inBasket = useList("basket").find((i) => i.slug === item.slug);
  const inQuote = useList("quote").some((i) => i.slug === item.slug);

  const toBasket = () => {
    setNotice({
      list: "basket",
      text: addItem("basket", item, qty)
        ? `Added ${qty} to your basket.`
        : "Your basket is full. Check out or remove something first.",
    });
    setQty(1);
  };
  const toQuote = () => {
    setNotice({
      list: "quote",
      text: addItem("quote", { ...item, price: null }, 1)
        ? "Added to your quote list."
        : "Your quote list is full. Send it or remove something first.",
    });
  };

  return (
    <div className="mt-5 space-y-3">
      {buyable ? (
        <div className="flex gap-2">
          <div className="flex h-12 shrink-0 items-center rounded-full border bg-background">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground disabled:opacity-40"
              aria-label="One fewer"
            >
              <Minus className="size-4" />
            </button>
            <span
              className="w-7 text-center font-semibold tabular-nums"
              aria-live="polite"
            >
              <span className="sr-only">Quantity </span>
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(MAX_QUANTITY, q + 1))}
              className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground"
              aria-label="One more"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <Button
            type="button"
            onClick={toBasket}
            className={`${big} flex-1 shadow-md shadow-primary/20`}
          >
            <ShoppingCart className="size-4.5!" />
            Add to basket
          </Button>
        </div>
      ) : (
        <Button asChild className={`${big} w-full shadow-md shadow-primary/20`}>
          <Link href={quoteHref} prefetch={false}>
            <FileText className="size-4.5!" />
            {outOfStock ? "Ask when it's back" : "Request a quote"}
          </Link>
        </Button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={toQuote}
          className={`${big} px-3`}
          aria-pressed={inQuote}
        >
          {inQuote ? (
            <Check className="size-4.5! text-emerald-600" />
          ) : (
            <ListPlus className="size-4.5!" />
          )}
          {inQuote ? "In quote list" : "Add to quote"}
        </Button>
        <Button
          asChild
          variant="outline"
          className={`${big} px-3 hover:border-[#25D366] hover:bg-[#25D366]/10`}
        >
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="size-4.5 text-[#25D366]" />
            WhatsApp
          </a>
        </Button>
      </div>

      <p
        aria-live="polite"
        className="min-h-5 text-center text-sm text-muted-foreground"
      >
        {notice ? (
          <>
            {notice.text}{" "}
            <Link
              href={`/${notice.list}`}
              className="font-semibold text-primary hover:underline"
            >
              {notice.list === "quote" ? "View quote list" : "View basket"}
            </Link>
          </>
        ) : inBasket ? (
          <>
            {inBasket.quantity} in your basket.{" "}
            <Link
              href="/basket"
              className="font-semibold text-primary hover:underline"
            >
              View basket
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}
