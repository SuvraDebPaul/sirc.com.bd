// src/lib/cron.ts
// Lets only Vercel's scheduler start the jobs in src/app/api/cron: it sends the CRON_SECRET
// variable in the Authorization header. Without that variable nobody can.
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

export function fromScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization");
  return Boolean(
    secret &&
      given &&
      timingSafeEqual(digest(given), digest(`Bearer ${secret}`)),
  );
}
