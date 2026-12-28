// src/app/(public)/quote/quote-list-view.tsx
"use client";

import { FileText, LayoutGrid, ListChecks } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  EmptyList,
  ListLines,
  ListSkeleton,
} from "@/components/cart/list-lines";
import { Button } from "@/components/ui/button";
import { clearList, useHydrated, useList } from "@/lib/cart/store";
import { plural } from "@/lib/catalog/format";
import { shownName } from "@/lib/catalog/naming";
import { QuoteForm } from "../request-quote/quote-form";

export function QuoteListView() {
  const hydrated = useHydrated();
  // Added before names were shown this way
  const items = useList("quote").map((i) => ({
    ...i,
    name: shownName(i.name, i.brand),
  }));
  // After sending, the list is cleared but the form stays to show the reference
  const [sent, setSent] = useState(false);
  // Clear only after `sent` is committed, so the form is never swapped for the empty state
  useEffect(() => {
    if (sent) clearList("quote");
  }, [sent]);

  if (!hydrated) return <ListSkeleton />;

  if (!items.length && !sent) {
    return (
      <EmptyList
        icon={<ListChecks />}
        title="Your quote list is empty"
        text="Open any product and tap “Add to quote”. Collect everything you need, then send it as one request."
      >
        <Button asChild className="h-11 rounded-full px-6">
          <Link href="/products">
            <LayoutGrid /> Browse products
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-6">
          <Link href="/request-quote">
            <FileText /> Describe what you need
          </Link>
        </Button>
      </EmptyList>
    );
  }

  return (
    // Same tree shape before and after sending, so the form keeps its success state
    <div
      className={
        sent
          ? "mx-auto max-w-2xl"
          : "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-10"
      }
    >
      {sent ? null : (
        <section aria-labelledby="quote-items" className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="quote-items" className="font-heading text-lg font-semibold">
              {plural(items.length, "product")}
            </h2>
            <button
              type="button"
              onClick={() => clearList("quote")}
              className="text-sm text-muted-foreground hover:text-destructive"
            >
              Clear list
            </button>
          </div>
          <ListLines kind="quote" items={items} />
          <p className="mt-3 text-sm text-muted-foreground">
            Prices depend on configuration and calibration, so each item is
            quoted individually.{" "}
            <Link href="/products" className="font-semibold text-primary">
              Add more products
            </Link>
          </p>
        </section>
      )}

      <section
        aria-label="Your details"
        className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start"
      >
        <QuoteForm listItems={items} onSuccess={() => setSent(true)} />
      </section>
    </div>
  );
}
