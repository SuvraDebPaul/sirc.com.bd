// src/lib/forms/request-info.ts
// Who is submitting, without storing anything personal: a daily-salted IP hash for
// rate limiting, and the path of the page the form was sent from.
import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";

export async function requestInfo() {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  const ipHash = createHash("sha256")
    .update(`${ip}|${new Date().toISOString().slice(0, 10)}`)
    .digest("hex");

  let sourcePath: string | undefined;
  try {
    sourcePath = new URL(h.get("referer") ?? "").pathname.slice(0, 200);
  } catch {
    sourcePath = undefined;
  }
  return { ipHash, sourcePath };
}

export const RATE_WINDOW_MS = 10 * 60 * 1000;
export const RATE_MAX = 5;
export const rateWindowStart = () => new Date(Date.now() - RATE_WINDOW_MS);

/** Prisma's unique-constraint error, e.g. a reference number clash. */
export const isUniqueClash = (e: unknown) =>
  (e as { code?: string } | null)?.code === "P2002";
