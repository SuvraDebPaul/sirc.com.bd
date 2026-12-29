// src/lib/admin/settings/profile-actions.ts
// Profiles: the general details, profile picture and signature of a staff account.
// Everyone edits their own; admins edit anyone's. Sign-in name, email and role stay with
// the admin-only account form (staff-actions).
"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { idSchema } from "@/lib/forms/fields";
import { TO_FIX } from "@/lib/forms/to-fix";
import {
  createUploadTicket,
  destroyImage,
  folderPart,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

export type ProfileFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

type Result = { ok?: boolean; error?: string };
type ImageKind = "avatar" | "signature";

/** You, or an admin. */
async function editor(staffId: string) {
  const me = await requireStaff();
  if (!idSchema.safeParse(staffId).success) return null;
  if (me.id !== staffId && me.role !== "ADMIN") return null;
  return me;
}

const optional = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `Keep the ${what} under ${max} characters`)
    .transform((v) => v || null);

const phone = (what: string) =>
  z
    .string()
    .trim()
    .max(30, `Keep the ${what} under 30 characters`)
    .refine(
      (v) => !v || /^[\d+\-\s()]+$/.test(v),
      "Digits, spaces, + and - only",
    )
    .transform((v) => v || null);

const profileSchema = z.object({
  id: idSchema,
  name: z
    .string()
    .trim()
    .min(2, "Enter the full name")
    .max(100, "Keep it under 100 characters"),
  designation: optional(80, "designation"),
  department: optional(80, "department"),
  phone: phone("mobile number"),
  officePhone: phone("office number"),
  workEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine(
      (v) => !v || z.string().email().safeParse(v).success,
      "Enter a valid email address",
    )
    .transform((v) => v || null),
  signOnDocuments: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function saveStaffProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const entries = Object.fromEntries(formData);
  const me = await editor(String(entries.id ?? ""));
  if (!me) return { error: "You can only change your own profile." };
  const parsed = profileSchema.safeParse(entries);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { error: TO_FIX, fieldErrors };
  }
  const { id, ...data } = parsed.data;
  const before = await prisma.staff.findUnique({
    where: { id },
    select: { name: true },
  });
  if (!before) return { error: "This account no longer exists." };
  await prisma.staff.update({ where: { id }, data });
  await prisma.activity.create({
    data: {
      subjectType: "STAFF",
      subjectId: id,
      staffId: me.id,
      action: "edited",
      detail:
        before.name !== data.name
          ? `Name changed from ${before.name} to ${data.name}`
          : "Profile updated",
    },
  });
  // Re-renders the page and the sidebar badge
  updateTag("staff-badge");
  return { ok: true };
}

/** A signed upload for a profile picture or signature. */
export async function getStaffImageTicket(
  staffId: string,
  kind: ImageKind,
): Promise<UploadTicket | { error: string }> {
  if (!(await editor(staffId)))
    return { error: "You can only change your own profile." };
  const staff = await prisma.staff.findUnique({
    where: { id: staffId },
    select: { name: true },
  });
  if (!staff) return { error: "This account no longer exists." };
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.staff,
      name: `${folderPart(staff.name, "staff")}-${kind}`,
      tags: [kind === "avatar" ? "staff-photo" : "staff-signature"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Saves (or clears) the picture right after upload; the old file is deleted. */
export async function setStaffImage(
  staffId: string,
  kind: ImageKind,
  url: string | null,
): Promise<Result> {
  const me = await editor(staffId);
  if (!me) return { error: "You can only change your own profile." };
  if (url && !publicIdFromUrl(url, UPLOAD_FOLDERS.staff))
    return { error: "Upload the picture here instead of linking to it." };
  const field = kind === "avatar" ? "avatarUrl" : "signatureUrl";
  const before = await prisma.staff.findUnique({
    where: { id: staffId },
    select: { avatarUrl: true, signatureUrl: true },
  });
  if (!before) return { error: "This account no longer exists." };
  await prisma.staff.update({
    where: { id: staffId },
    data: { [field]: url },
  });
  const old = before[field];
  const oldId =
    old && old !== url ? publicIdFromUrl(old, UPLOAD_FOLDERS.staff) : null;
  if (oldId) await destroyImage(oldId);
  await prisma.activity.create({
    data: {
      subjectType: "STAFF",
      subjectId: staffId,
      staffId: me.id,
      action: "edited",
      detail: `${kind === "avatar" ? "Profile picture" : "Signature"} ${url ? (old ? "replaced" : "added") : "removed"}`,
    },
  });
  // Re-renders the page and the sidebar badge
  updateTag("staff-badge");
  return { ok: true };
}
