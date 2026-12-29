// src/lib/admin/shared/format.ts
// Dates and times in Bangladesh time for the back office.

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
});

export const formatDateTime = (d: Date) => dateTime.format(d);

/** "5 min ago", "3 h ago", "yesterday", else "12 Nov". */
export function formatAgo(d: Date, now = Date.now()) {
  const mins = Math.round((now - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  if (hours < 48) return "yesterday";
  return dateOnly.format(d);
}
