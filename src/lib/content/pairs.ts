// src/lib/content/pairs.ts
// Repeated title + text entries stored as JSON: process steps, FAQs, "Where we help" cards.
// Shared by server and client code.

export type Pair = { title: string; body: string };

const text = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .trim()
        .replace(/[ \t]+/g, " ")
        .slice(0, max)
    : "";

/** Whatever was stored or posted → clean entries; empty ones dropped. */
export function sanitizePairs(
  raw: unknown,
  { max = 20, title = 160, body = 1200 } = {},
): Pair[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p) => ({
      title: text((p as Partial<Pair>)?.title, title),
      body: text((p as Partial<Pair>)?.body, body),
    }))
    .filter((p) => p.title || p.body)
    .slice(0, max);
}

/** Parses the JSON a pairs field posts; null when it can't be read. */
export function parsePairs(
  json: string,
  limits?: Parameters<typeof sanitizePairs>[1],
) {
  try {
    return sanitizePairs(JSON.parse(json || "[]"), limits);
  } catch {
    return null;
  }
}
