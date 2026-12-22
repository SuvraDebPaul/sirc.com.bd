// src/lib/admin/follow-up.ts
// How a follow-up date reads in the back office: "Today", "Overdue since 3 Dec", "12 Dec 2026".
import { formatDay } from "@/lib/quotations/dates";

const dhakaDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);

export function followUpStatus(at: Date, now = new Date()) {
  const day = dhakaDay(at);
  const today = dhakaDay(now);
  if (day === today) return { day, label: "Today", due: true, overdue: false };
  if (day < today)
    return {
      day,
      label: `Overdue since ${formatDay(day)}`,
      due: true,
      overdue: true,
    };
  return { day, label: formatDay(day), due: false, overdue: false };
}
