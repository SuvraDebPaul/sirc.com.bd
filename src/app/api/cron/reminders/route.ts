// src/app/api/cron/reminders/route.ts
// Emails the to-do list every morning. Vercel calls this on the schedule in vercel.json
// (02:00 UTC, so some time between 8 and 9 in Bangladesh) with the CRON_SECRET variable in
// the Authorization header; anyone else is turned away, and so is everyone without it set.
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { sendMorningTodo } from "@/lib/mail/todo";

const digest = (s: string) => createHash("sha256").update(s).digest();

function allowed(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization");
  return Boolean(
    secret &&
      given &&
      timingSafeEqual(digest(given), digest(`Bearer ${secret}`)),
  );
}

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!allowed(request))
    return Response.json({ error: "Not allowed" }, { status: 401, headers });
  try {
    const result = await sendMorningTodo();
    return Response.json(result, { status: result.ok ? 200 : 502, headers });
  } catch (e) {
    console.error("[cron] to-do email failed:", (e as Error).message);
    return Response.json({ ok: false }, { status: 500, headers });
  }
}
