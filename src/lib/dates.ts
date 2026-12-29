// src/lib/dates.ts
// Quotation dates are calendar days in Bangladesh ("valid until 25 Dec"). They're stored as
// DATE columns, which come back as midnight UTC, so they're always read in UTC here.
// Safe to import from server and client code.

const ymd = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today in Bangladesh, "2026-12-10". */
export const dhakaToday = (now = new Date()) => ymd.format(now);

/** "2026-12-10" as a DATE column stores it. */
export const dayDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** "2026-12-10" + 15 → "2026-12-25". */
export function addDays(day: string, days: number) {
  const d = dayDate(day);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A DATE column (or "YYYY-MM-DD") as "YYYY-MM-DD". */
export const dayOf = (d: Date | string) =>
  typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);

/** Past its last valid day. */
export const isExpired = (validUntil: Date | string, now = new Date()) =>
  dayOf(validUntil) < dhakaToday(now);

const longDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "25 Dec 2026" for a DATE column. */
export const formatDay = (d: Date | string) =>
  longDay.format(dayDate(dayOf(d)));

const dhakaLongDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "10 Dec 2026" for a timestamp, in Bangladesh time. */
export const formatDhakaDay = (d: Date) => dhakaLongDay.format(d);

const postDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-08-05" → "5 August 2026", on articles. */
export const formatPostDate = (day: string) => postDate.format(dayDate(day));
