// src/lib/auth/session.ts
// Database sessions for back-office staff. The browser holds a random token in an
// httpOnly cookie; the database holds only its SHA-256, so a leaked database can't be
// used to sign in. Every admin request checks the session against the database, so
// signing out, deactivating an account or deleting a session takes effect at once.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cacheLife, cacheTag, io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { StaffRole } from "../../../generated/prisma/client";

export const SESSION_COOKIE = "sirc_staff";
const SESSION_DAYS = 7;

export type CurrentStaff = {
  id: string;
  name: string;
  username: string | null;
  email: string | null;
  role: StaffRole;
  /** Profile picture, for the sidebar. */
  avatarUrl: string | null;
  designation: string | null;
  /** Signed in with a temporary password: must choose their own first. */
  mustChangePassword: boolean;
};

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createSession(staffId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 200);

  await prisma.$transaction([
    prisma.staffSession.create({
      data: { tokenHash: hashToken(token), staffId, expiresAt, userAgent },
    }),
    prisma.staff.update({
      where: { id: staffId },
      data: { lastLoginAt: new Date() },
    }),
    // Housekeeping: expired sessions for this account
    prisma.staffSession.deleteMany({
      where: { staffId, expiresAt: { lt: new Date() } },
    }),
  ]);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.staffSession.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }
  jar.delete(SESSION_COOKIE);
}

/** The signed-in staff member, or null. Checked against the database; cached per request. */
export const getCurrentStaff = cache(async () =>
  lookupSession((await cookies()).get(SESSION_COOKIE)?.value),
);

/**
 * Name and role for the sidebar. Kept in the browser for 5 minutes so the admin frame
 * can render instantly on navigation. Display only: never use it to decide access;
 * pages and actions call requireStaff(), which always checks the database.
 */
export async function getStaffBadge() {
  "use cache: private";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });
  // Profile changes (picture, name, designation) expire it at once
  cacheTag("staff-badge");
  return lookupSession((await cookies()).get(SESSION_COOKIE)?.value);
}

async function lookupSession(
  token: string | undefined,
): Promise<CurrentStaff | null> {
  if (!token || token.length > 100) return null;
  // Request-time work follows (database read, expiry check against the clock)
  await io();

  const session = await prisma.staffSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      expiresAt: true,
      staff: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          role: true,
          avatarUrl: true,
          designation: true,
          isActive: true,
          mustChangePassword: true,
        },
      },
    },
  });
  if (!session || session.expiresAt < new Date() || !session.staff.isActive) {
    return null;
  }
  const { isActive: _, ...staff } = session.staff;
  return staff;
}

/**
 * Use at the top of every admin page and server action. Someone still on a temporary
 * password is sent to choose their own first (only the account page lets them through).
 */
export async function requireStaff(options?: { passwordChange?: boolean }) {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (staff.mustChangePassword && !options?.passwordChange) {
    redirect("/admin/account");
  }
  return staff;
}

/** Signs the account out everywhere except this browser (after a password change). */
export async function deleteOtherSessions(staffId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await prisma.staffSession.deleteMany({
    where: {
      staffId,
      ...(token ? { NOT: { tokenHash: hashToken(token) } } : {}),
    },
  });
}

/** Where an account is signed in, the newest first; `current` is this browser. */
export async function listDevices(staffId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const mine = token ? hashToken(token) : null;
  const rows = await prisma.staffSession.findMany({
    where: { staffId, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, userAgent: true, createdAt: true, tokenHash: true },
  });
  return rows.map(({ tokenHash, ...s }) => ({
    ...s,
    current: tokenHash === mine,
  }));
}

/** Admin-only pages and actions: staff are sent back to the dashboard. */
export async function requireAdmin() {
  const staff = await requireStaff();
  if (staff.role !== "ADMIN") redirect("/admin");
  return staff;
}
