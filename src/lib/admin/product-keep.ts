// src/lib/admin/product-keep.ts
// Details typed on a quotation or invoice line that staff chose to keep: they go to the
// product too, so they're filled in the next time.
import "server-only";
import { prisma } from "@/lib/prisma";
import type { DocBase } from "./document-input";
import { logProduct, refreshStorefront } from "./product-save";

export async function keepOnProducts(
  lines: DocBase["lines"],
  staffId: string,
  /** "quotation QT-0000012" */
  source: string,
) {
  const saved: string[] = [];
  for (const l of lines) {
    if (!l.productId || !(l.keepDetails || l.keepPrice)) continue;
    const before = await prisma.product.findUnique({
      where: { id: l.productId },
      select: {
        model: true,
        countryOfOrigin: true,
        price: true,
        compareAtPrice: true,
      },
    });
    if (!before) continue;
    const model = l.keepDetails && l.model !== (before.model ?? "") && l.model;
    const country =
      l.keepDetails && l.origin !== (before.countryOfOrigin ?? "") && l.origin;
    const price =
      l.keepPrice && l.unitPrice !== before.price && Math.round(l.unitPrice);
    const changed = [
      model && "model",
      country && "country of origin",
      price && "price",
    ].filter(Boolean);
    if (!changed.length) continue;
    await prisma.product.update({
      where: { id: l.productId },
      data: {
        ...(model ? { model } : {}),
        ...(country ? { countryOfOrigin: country } : {}),
        ...(price
          ? {
              priceMode: "FIXED",
              price,
              // An old price only makes sense above the new one
              ...(before.compareAtPrice && before.compareAtPrice <= price
                ? { compareAtPrice: null }
                : {}),
            }
          : {}),
      },
    });
    await logProduct(
      l.productId,
      staffId,
      "edited",
      `Edited ${changed.join(", ")}, from ${source}`,
    );
    saved.push(l.productId);
  }
  if (saved.length) await refreshStorefront(saved);
}
