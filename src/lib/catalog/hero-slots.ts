// src/lib/catalog/hero-slots.ts
// How many slides the home page has room for, and how many of a slide's models. The slider
// and the back office both ask here. Safe to import from server and client code.

/** What an admin can choose from, and what it is until then. */
export const SLIDE_LIMIT = { min: 3, max: 99, start: 21 };

/** Beside the highlight tiles, and with the row to themselves. */
export const MODELS_NARROW = 8;
const MODELS_WIDE = 12;

export function modelSlots({
  models,
  total,
  href,
  highlights,
}: {
  /** Published models of the slide. */
  models: number;
  /** Published products in the whole range. */
  total: number;
  /** Where "View all" goes. */
  href: string;
  highlights: number;
}) {
  const capacity = highlights && models ? MODELS_NARROW : MODELS_WIDE;
  // The last spot goes to the rest of the range. Two rows stay even: 7 models and
  // "View all", or 5 and "View all"
  const hasRest =
    models > capacity ||
    (total > models && href !== "" && !href.startsWith("/product/"));
  const room = Math.min(models, hasRest ? capacity - 1 : capacity);
  return {
    capacity,
    hasRest,
    shown: hasRest && room > capacity / 2 && room % 2 === 0 ? room - 1 : room,
  };
}
