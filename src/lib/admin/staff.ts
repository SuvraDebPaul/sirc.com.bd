// src/lib/admin/staff.ts
// Back-office reads for staff accounts. Admin only, except the signed-in person's own account.
import "server-only";
import { io } from "next/cache";
import { listDevices, requireAdmin, requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

/** Everything the profile editor shows (see components/admin/profile-forms). */
export const profileSelect = {
  id: true,
  name: true,
  designation: true,
  department: true,
  phone: true,
  officePhone: true,
  workEmail: true,
  email: true,
  avatarUrl: true,
  signatureUrl: true,
  signOnDocuments: true,
} as const;

export async function listStaff() {
  const me = await requireAdmin();
  await io();
  const now = new Date();
  const rows = await prisma.staff.findMany({
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      designation: true,
      department: true,
      phone: true,
      avatarUrl: true,
      signatureUrl: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      _count: { select: { sessions: { where: { expiresAt: { gt: now } } } } },
    },
  });
  return { me, rows };
}

export async function getStaffMember(id: string) {
  const me = await requireAdmin();
  await io();
  const now = new Date();
  const staff = await prisma.staff.findUnique({
    where: { id },
    select: {
      ...profileSelect,
      username: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      sessions: {
        where: { expiresAt: { gt: now } },
        orderBy: { createdAt: "desc" },
        select: { id: true, userAgent: true, createdAt: true, expiresAt: true },
      },
      _count: { select: { activities: true } },
    },
  });
  return staff ? { me, staff } : null;
}

export type StaffMember = NonNullable<
  Awaited<ReturnType<typeof getStaffMember>>
>["staff"];

/** The signed-in person's own account, including while on a temporary password. */
export async function getOwnAccount() {
  const me = await requireStaff({ passwordChange: true });
  await io();
  const [devices, profile] = await Promise.all([
    listDevices(me.id),
    prisma.staff.findUniqueOrThrow({
      where: { id: me.id },
      select: { ...profileSelect, updatedAt: true },
    }),
  ]);
  return { me, profile, devices };
}

/** What still has to be filled in for a complete signature on documents. */
export const missingFromProfile = (s: {
  name: string;
  designation: string | null;
  phone: string | null;
  signatureUrl: string | null;
}) =>
  [
    s.name.trim().split(/\s+/).length < 2 && "full name",
    !s.designation && "designation",
    !s.phone && "mobile number",
    !s.signatureUrl && "signature",
  ].filter((m): m is string => Boolean(m));

/** "Chrome on Windows" from a user-agent string; good enough to recognise a device. */
export function describeDevice(userAgent: string | null) {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : "Browser";
  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /Android/.test(userAgent)
      ? "Android"
      : /iPhone|iPad/.test(userAgent)
        ? "iPhone/iPad"
        : /Mac OS X/.test(userAgent)
          ? "Mac"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "unknown system";
  return `${browser} on ${os}`;
}
