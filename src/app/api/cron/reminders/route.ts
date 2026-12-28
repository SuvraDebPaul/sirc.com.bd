// src/app/api/cron/reminders/route.ts
// Emails the to-do list every morning. Vercel calls this on the schedule in vercel.json
// (02:00 UTC, so some time between 8 and 9 in Bangladesh); anyone else is turned away.
import { fromScheduler } from "@/lib/cron";
import { sendMorningTodo } from "@/lib/mail/todo";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!fromScheduler(request))
    return Response.json({ error: "Not allowed" }, { status: 401, headers });
  try {
    const result = await sendMorningTodo();
    return Response.json(result, { status: result.ok ? 200 : 502, headers });
  } catch (e) {
    console.error("[cron] to-do email failed:", (e as Error).message);
    return Response.json({ ok: false }, { status: 500, headers });
  }
}
