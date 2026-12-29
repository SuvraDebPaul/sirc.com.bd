// src/components/content/article-preview.tsx
// An article as visitors will see it, for staff: with what's in the writing screen now, also
// when that isn't saved yet. The browser keeps it (lib/content/article-copy.ts), so the
// preview follows along in its own tab while the article is written in the other.
"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useProducts } from "@/components/admin/website/blocks/use-products";
import type { ProductCard } from "@/lib/catalog/types";
import {
  type ArticleValues,
  copyKey,
  differs,
  parseCopy,
  readCopy,
  startValues,
  valuesOf,
} from "@/lib/content/article-copy";
import {
  linkedProducts,
  readMinutesOf,
  shownProducts,
} from "@/lib/content/rich-text";
import { ArticleView } from "./article-view";

export function ArticlePreview({
  id,
  saved = startValues(),
  published = false,
  products,
  today,
  children,
}: {
  /** Leave out for the one that's new. */
  id?: string;
  saved?: ArticleValues;
  published?: boolean;
  /** Those shown in the saved text. */
  products?: ProductCard[];
  /** YYYY-MM-DD, for an article without a date. */
  today: string;
  /** Beside the article. */
  children: ReactNode;
}) {
  const [unsaved, setUnsaved] = useState<ArticleValues | null>(null);
  useEffect(() => {
    const copy = readCopy(id);
    if (copy && differs(copy, saved)) setUnsaved(valuesOf(copy.fields));
    const follow = (e: StorageEvent) => {
      if (e.key !== copyKey(id)) return;
      // It goes away with a save, which is what's shown already
      const next = parseCopy(e.newValue);
      if (next) setUnsaved(valuesOf(next.fields));
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [id, saved]);

  const v = unsaved ?? saved;
  const links = (a: ArticleValues) => linkedProducts(a.body).join();
  const known = useProducts(shownProducts(v.body), products);
  return (
    <>
      <p className="rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <strong className="font-semibold">Preview.</strong>{" "}
        {published
          ? unsaved
            ? "With your latest changes. Visitors see them when you save."
            : "This is how it is on the website now."
          : "Only staff can see this page. It follows along while you write."}
        {links(v) === links(saved)
          ? null
          : " Instruments you linked are added at the bottom after you save."}
      </p>
      <ArticleView
        post={{
          ...v,
          title: v.title || "No title yet",
          category: v.category || "No category yet",
          coverImage: v.coverImage || null,
          readMinutes: readMinutesOf(v.body),
          publishedAt: v.publishedAt || today,
        }}
        products={[...known.values()].filter((p) => p !== null)}
      >
        {children}
      </ArticleView>
    </>
  );
}
