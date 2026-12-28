// src/lib/backup/keep.ts
// How long backups are kept, and when the last one is too old. No database access here.

export const KEEP_DAYS = 30;
export const KEEP_MONTHS = 12;
/** One a day, at any time within its hour, and room for a slow start. */
export const LATE_HOURS = 36;
/** Still "running" after this long means it was cut off. */
export const STUCK_MINUTES = 10;

const DAY = 86_400_000;
/** The month in Bangladesh, "2026-12". */
const monthOf = (d: Date) =>
  new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 7);

/**
 * The ones to remove: older than 30 days, except the first good one of each month for a
 * year. The newest good one always stays, however old.
 */
export function outdated<
  T extends { id: string; status: string; createdAt: Date },
>(rows: T[], now = new Date()): T[] {
  const age = (r: T) => (now.getTime() - r.createdAt.getTime()) / DAY;
  const good = rows
    .filter((r) => r.status === "DONE")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const keep = new Set<string>();
  const months = new Set<string>();
  for (const r of good) {
    const month = monthOf(r.createdAt);
    if (!months.has(month) && age(r) <= KEEP_MONTHS * 31) keep.add(r.id);
    months.add(month);
  }
  const newest = good.at(-1);
  if (newest) keep.add(newest.id);
  return rows.filter((r) => age(r) > KEEP_DAYS && !keep.has(r.id));
}

export const isLate = (last: Date | null | undefined, now = Date.now()) =>
  !last || now - last.getTime() > LATE_HOURS * 3_600_000;

/** "sirc-backup-2026-12-28-0231.gz", in Bangladesh time. */
export const backupFileName = (d: Date) =>
  `sirc-backup-${new Date(d.getTime() + 6 * 3_600_000)
    .toISOString()
    .slice(0, 16)
    .replace("T", "-")
    .replace(":", "")}.gz`;

export const formatSize = (bytes: number) =>
  bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
