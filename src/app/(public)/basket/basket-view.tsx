// src/app/(public)/basket/basket-view.tsx
"use client";

import {
  ArrowRight,
  Banknote,
  LayoutGrid,
  ListPlus,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from "lucide-react";
import Link from "next/link";
import {
  EmptyList,
  ListLines,
  ListSkeleton,
} from "@/components/cart/list-lines";
import {
  unavailableText,
  useLiveBasket,
} from "@/components/cart/use-live-basket";
import { useSiteSettings } from "@/components/providers/site-settings";
import { Button } from "@/components/ui/button";
import { addItem, clearList, removeItem, useHydrated } from "@/lib/cart/store";
import { formatPrice, plural } from "@/lib/catalog/format";

export function BasketView() {
  const { delivery } = useSiteSettings();
  const hydrated = useHydrated();
  const { lines, buyable, subtotal, verified } = useLiveBasket();

  if (!hydrated) return <ListSkeleton />;

  if (!lines.length) {
    return (
      <EmptyList
        icon={<ShoppingCart />}
        title="Your basket is empty"
        text="Instruments with a listed price can be ordered online and paid for on delivery. Everything else can be added to a quote list."
      >
        <Button asChild className="h-11 rounded-full px-6">
          <Link href="/products#ready">
            <LayoutGrid /> Shop ready-to-ship
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-6">
          <Link href="/quote">
            <ListPlus /> Open quote list
          </Link>
        </Button>
      </EmptyList>
    );
  }

  const units = buyable.reduce((n, l) => n + l.quantity, 0);
  const lowestFee = Math.min(...delivery.zones.map((z) => z.fee));
  const freeShipping =
    delivery.freeFrom !== null && subtotal >= delivery.freeFrom;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
      <section aria-labelledby="basket-items" className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="basket-items" className="font-heading text-lg font-semibold">
            {plural(lines.length, "product")}
          </h2>
          <button
            type="button"
            onClick={() => clearList("basket")}
            className="text-sm text-muted-foreground hover:text-destructive"
          >
            Empty basket
          </button>
        </div>
        <ListLines
          kind="basket"
          items={lines}
          renderMeta={(item) => {
            const line = lines.find((l) => l.slug === item.slug);
            const reason = line?.live?.reason;
            if (reason) {
              return (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    {unavailableText[reason]}
                  </span>
                  {reason !== "removed" ? (
                    <button
                      type="button"
                      onClick={() => {
                        addItem(
                          "quote",
                          { ...item, price: null },
                          item.quantity,
                        );
                        removeItem("basket", item.slug);
                      }}
                      className="font-semibold text-primary hover:underline"
                    >
                      Move to quote list
                    </button>
                  ) : null}
                </span>
              );
            }
            const price = line?.live?.price ?? item.price;
            return price ? (
              <span className="text-muted-foreground tabular-nums">
                {formatPrice(price)} each
              </span>
            ) : null;
          }}
          renderEnd={(item) => {
            const line = lines.find((l) => l.slug === item.slug);
            const price =
              line?.live?.buyable === false
                ? null
                : (line?.live?.price ?? item.price);
            return price ? (
              <span className="font-heading font-semibold tabular-nums">
                {formatPrice(price * item.quantity)}
              </span>
            ) : null;
          }}
        />
      </section>

      <aside className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="font-heading text-lg font-semibold">Order summary</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">
                Subtotal ({plural(units, "item")})
              </dt>
              <dd className="font-medium tabular-nums">
                {formatPrice(subtotal)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="text-right font-medium">
                {freeShipping ? "Free" : `From ${formatPrice(lowestFee)}`}
              </dd>
            </div>
          </dl>
          {delivery.freeFrom !== null && !freeShipping && subtotal > 0 ? (
            <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              Add {formatPrice(delivery.freeFrom - subtotal)} more for free
              delivery.
            </p>
          ) : null}
          <div className="mt-4 flex items-baseline justify-between border-t pt-4">
            <span className="font-medium">Estimated total</span>
            <span className="font-heading text-2xl font-semibold tabular-nums">
              {formatPrice(subtotal)}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Delivery is added at checkout, based on your district.
          </p>
          <Button
            asChild={buyable.length > 0 && verified}
            disabled={!buyable.length || !verified}
            className="mt-5 h-12 w-full rounded-full text-[15px] shadow-md shadow-primary/20"
          >
            {buyable.length > 0 && verified ? (
              <Link href="/checkout">
                Checkout <ArrowRight className="size-4.5!" />
              </Link>
            ) : (
              <span>{verified ? "Nothing to order" : "Checking prices…"}</span>
            )}
          </Button>
        </div>
        <ul className="space-y-3 px-1 text-sm">
          {[
            { icon: Banknote, text: "Pay in cash when your order arrives" },
            { icon: Truck, text: "Delivery anywhere in Bangladesh" },
            { icon: ShieldCheck, text: "Genuine products with warranty" },
          ].map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-2.5 text-muted-foreground"
            >
              <Icon
                className="size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              {text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
