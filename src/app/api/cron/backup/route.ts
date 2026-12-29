// src/app/api/cron/backup/route.ts
// Copies the database every night, then deletes the leads the privacy policy says are kept
// for two years only. Vercel calls this on the schedule in vercel.json (20:00 UTC, so some
// time between 2 and 3 at night in Bangladesh); anyone else is turned away.
import { revalidateTag } from "next/cache";
import { nightlyBackup } from "@/lib/backup/run";
import { label } from "@/lib/catalog/labels";
import { fromScheduler } from "@/lib/cron";
import { deleteOldLeads } from "@/lib/leads/old-leads";

export const maxDuration = 300;

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!fromScheduler(request))
    return Response.json({ error: "Not allowed" }, { status: 401, headers });
  // The list of pages for search engines: once a night, not with every product saved
  revalidateTag(label.sitemap, { expire: 0 });
  const backup = await nightlyBackup();
  // Nothing is deleted that tonight's backup doesn't hold
  if (!backup.ok) return Response.json(backup, { status: 500, headers });
  try {
    const deleted = await deleteOldLeads();
    return Response.json({ ok: true, deleted }, { headers });
  } catch (e) {
    console.error("[cron] deleting old leads failed:", (e as Error).message);
    const error = "The backup is made, but old leads weren't deleted.";
    return Response.json({ ok: false, error }, { status: 500, headers });
  }
}
