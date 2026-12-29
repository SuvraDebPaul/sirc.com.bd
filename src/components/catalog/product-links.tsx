// src/components/catalog/product-links.tsx
// Hundreds of products as text links. Drawn by the browser's code from bare names and
// addresses, so a long list adds little to the page; search engines still get every link.
"use client";

import Link from "next/link";

export function ProductLinks({
  products,
}: {
  products: [slug: string, name: string][];
}) {
  return (
    <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 xl:grid-cols-3">
      {products.map(([slug, name]) => (
        <li key={slug} className="min-w-0">
          <Link
            href={`/product/${slug}`}
            prefetch={false}
            className="block truncate text-muted-foreground hover:text-primary hover:underline"
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
