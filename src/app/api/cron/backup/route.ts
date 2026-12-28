// src/app/api/cron/backup/route.ts
// Copies the database every night. Vercel calls this on the schedule in vercel.json
// (20:00 UTC, so some time between 2 and 3 at night in Bangladesh); anyone else is turned
// away.
import { nightlyBackup } from "@/lib/backup/run";
import { fromScheduler } from "@/lib/cron";

export const maxDuration = 300;

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!fromScheduler(request))
    return Response.json({ error: "Not allowed" }, { status: 401, headers });
  const result = await nightlyBackup();
  return Response.json(result, { status: result.ok ? 200 : 500, headers });
}
