// src/lib/forms/again.ts
// A form sent once more because the first time got no answer. It may have arrived all the
// same, with only the answer lost, so the second one says how long ago the first was sent
// and the server looks for it before it records another.

/** Milliseconds since it was first sent. */
export const AGAIN = "again";

const DAY = 24 * 60 * 60 * 1000;

/** From when to look for the first one; null when this is no second try. */
export function sentSince(data: FormData) {
  const ago = Number(data.get(AGAIN) || Number.NaN);
  // A minute more, for the time both were on their way
  return ago >= 0 && ago < DAY ? new Date(Date.now() - ago - 60_000) : null;
}

type Line = { productId: string | null; quantity: number };

/** Whether two lists hold the same products and quantities, in any order. */
export const sameLines = (a: Line[], b: Line[]) => {
  const text = (lines: Line[]) =>
    lines
      .map((l) => `${l.productId} ${l.quantity}`)
      .sort()
      .join();
  return text(a) === text(b);
};
