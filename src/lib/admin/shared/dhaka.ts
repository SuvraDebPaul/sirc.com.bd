// src/lib/admin/shared/dhaka.ts
// Day boundaries in Bangladesh time (UTC+6, no daylight saving) for follow-up dates.
// Plain module: safe in server and client code.
import { dayDate } from "@/lib/dates";

const DHAKA_OFFSET = 6 * 3_600_000;

/** Midnight at the start of tomorrow in Bangladesh, as a UTC instant. */
export function startOfTomorrowDhaka(now = Date.now()) {
  const local = new Date(now + DHAKA_OFFSET);
  return new Date(
    Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate() + 1,
    ) - DHAKA_OFFSET,
  );
}

/** "2026-12-12" → midnight that day in Bangladesh (what a follow-up date is saved as). */
export const dhakaDayStart = (day: string) =>
  new Date(dayDate(day).getTime() - DHAKA_OFFSET);
