// src/lib/content/dates.ts
const postDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-08-05" → "5 August 2026" */
export const formatPostDate = (ymd: string) =>
  postDate.format(new Date(`${ymd}T00:00:00Z`));
