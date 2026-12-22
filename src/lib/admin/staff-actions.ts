// src/lib/admin/staff-actions.ts
// Staff accounts. Admins add people, change roles, reset passwords, sign people out and
// switch accounts off. Everyone can change their own password.
//
// Guard rails: nobody can lock themselves out from here (no changing your own role,
// deactivating or deleting yourself), and the last active admin can't be removed.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { USERNAME_HINT, USERNAME_PATTERN } from "@/lib/auth/identity";
import {
  generateTempPassword,
  hashPassword,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from "@/lib/auth/password";
import {
  deleteOtherSessions,
  requireAdmin,
  requireStaff,
} from "@/lib/auth/session";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";

export type StaffFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Shown once to the admin, who passes it on. Never stored in plain text. */
  tempPassword?: string;
  id?: string;
};

type Result = { ok?: boolean; error?: string; tempPassword?: string };

const roleName = { ADMIN: "Admin", STAFF: "Staff" } as const;

/** Empty inputs count as "not given". */
const blankToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const details = z
  .object({
    name: z.string().trim().min(2, "Enter their name").max(100),
    username: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(USERNAME_PATTERN, USERNAME_HINT)
        .optional(),
    ),
    email: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .toLowerCase()
        .email("Enter a valid email address")
        .max(200)
        .optional(),
    ),
    role: z.enum(["ADMIN", "STAFF"], { message: "Choose a role" }),
    designation: z.preprocess(
      blankToUndefined,
      z.string().trim().max(80, "Keep it under 80 characters").optional(),
    ),
    phone: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .max(30, "Keep it under 30 characters")
        .regex(/^[\d+\-\s()]+$/, "Digits, spaces, + and - only")
        .optional(),
    ),
  })
  .superRefine((v, ctx) => {
    if (!v.username && !v.email) {
      ctx.addIssue({
        code: "custom",
        path: ["username"],
        message: "Enter a username, an email, or both",
      });
    }
  });

type Details = z.infer<typeof details>;

/** Username and email must each belong to one account only. */
async function clashes(v: Details, exceptId?: string) {
  const taken = await prisma.staff.findMany({
    where: {
      OR: [
        ...(v.username ? [{ username: v.username }] : []),
        ...(v.email ? [{ email: v.email }] : []),
      ],
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
    select: { username: true, email: true },
  });
  const out: Record<string, string> = {};
  for (const t of taken) {
    if (v.username && t.username === v.username)
      out.username = "This username is already taken";
    if (v.email && t.email === v.email)
      out.email = "There is already an account with this email";
  }
  return Object.keys(out).length ? out : null;
}

const RACE = {
  error: "That username or email was just taken. Please try another.",
};

function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues)
    out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

function log(staffId: string, byId: string, action: string, detail: string) {
  return prisma.activity.create({
    data: {
      subjectType: "STAFF",
      subjectId: staffId,
      staffId: byId,
      action,
      detail,
    },
  });
}

/** Would this change leave no active admin? */
async function isLastActiveAdmin(id: string) {
  const admins = await prisma.staff.findMany({
    where: { role: "ADMIN", isActive: true },
    select: { id: true },
  });
  return admins.length === 1 && admins[0].id === id;
}

/* ---------------------------------------------------------------- create */

export async function createStaff(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const me = await requireAdmin();
  const parsed = details.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;
  const taken = await clashes(v);
  if (taken) return { fieldErrors: taken };
  const tempPassword = generateTempPassword();
  try {
    const created = await prisma.staff.create({
      data: {
        name: v.name,
        role: v.role,
        username: v.username ?? null,
        email: v.email ?? null,
        designation: v.designation ?? null,
        phone: v.phone ?? null,
        passwordHash: await hashPassword(tempPassword),
        mustChangePassword: true,
      },
      select: { id: true },
    });
    await log(
      created.id,
      me.id,
      "created",
      `Account created as ${roleName[v.role]}`,
    );
    refresh();
    return { ok: true, tempPassword, id: created.id };
  } catch (e) {
    if (isUniqueClash(e)) return RACE;
    throw e;
  }
}

/* ------------------------------------------------------------------ edit */

export async function updateStaff(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const me = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const before = await prisma.staff.findUnique({ where: { id } });
  if (!before) return { error: "This account no longer exists." };
  // Name, designation and phone are edited in the Profile panel: keep them unless sent
  const parsed = details.safeParse({
    name: before.name,
    designation: before.designation ?? "",
    phone: before.phone ?? "",
    ...Object.fromEntries(formData),
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;

  if (before.role !== v.role) {
    if (id === me.id) {
      return {
        fieldErrors: {
          role: "You can't change your own role. Ask another admin.",
        },
      };
    }
    if (before.role === "ADMIN" && (await isLastActiveAdmin(id))) {
      return {
        fieldErrors: {
          role: "This is the only active admin. Make someone else an admin first.",
        },
      };
    }
  }

  const taken = await clashes(v, id);
  if (taken) return { fieldErrors: taken };
  try {
    await prisma.staff.update({
      where: { id },
      data: {
        name: v.name,
        role: v.role,
        username: v.username ?? null,
        email: v.email ?? null,
        designation: v.designation ?? null,
        phone: v.phone ?? null,
      },
    });
  } catch (e) {
    if (isUniqueClash(e)) return RACE;
    throw e;
  }

  if (before.role !== v.role) {
    await log(
      id,
      me.id,
      "role",
      `${roleName[before.role]} → ${roleName[v.role]}`,
    );
  }
  const changed = [
    before.name !== v.name && "name",
    before.username !== (v.username ?? null) && "username",
    before.email !== (v.email ?? null) && "email",
  ].filter(Boolean) as string[];
  if (changed.length) {
    const list =
      changed.length > 1
        ? `${changed.slice(0, -1).join(", ")} and ${changed.at(-1)}`
        : changed[0];
    await log(id, me.id, "edited", `Changed ${list}`);
  }
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------------- security */

/** New temporary password; signs them out everywhere. Your own: use "Your account". */
export async function resetStaffPassword(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (id === me.id) {
    return { error: "Change your own password on the “Your account” page." };
  }
  const tempPassword = generateTempPassword();
  const updated = await prisma.staff.updateMany({
    where: { id },
    data: {
      passwordHash: await hashPassword(tempPassword),
      mustChangePassword: true,
    },
  });
  if (!updated.count) return { error: "This account no longer exists." };
  await prisma.staffSession.deleteMany({ where: { staffId: id } });
  await log(id, me.id, "password", "Password reset; signed out of all devices");
  refresh();
  return { ok: true, tempPassword };
}

export async function signOutStaffEverywhere(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (id === me.id) {
    return {
      error: "To sign yourself out elsewhere, use the “Your account” page.",
    };
  }
  const { count } = await prisma.staffSession.deleteMany({
    where: { staffId: id },
  });
  await log(
    id,
    me.id,
    "signout",
    `Signed out of ${count} device${count === 1 ? "" : "s"}`,
  );
  refresh();
  return { ok: true };
}

/* ---------------------------------------------------------------- access */

export async function setStaffActive(
  id: string,
  active: boolean,
): Promise<Result> {
  const me = await requireAdmin();
  if (id === me.id) return { error: "You can't deactivate your own account." };
  const before = await prisma.staff.findUnique({
    where: { id },
    select: { role: true, isActive: true },
  });
  if (!before) return { error: "This account no longer exists." };
  if (before.isActive === active) return { ok: true };
  if (!active && before.role === "ADMIN" && (await isLastActiveAdmin(id))) {
    return {
      error: "This is the only active admin. Make someone else an admin first.",
    };
  }
  await prisma.staff.update({ where: { id }, data: { isActive: active } });
  // Deactivated: their open sessions stop working straight away
  if (!active) await prisma.staffSession.deleteMany({ where: { staffId: id } });
  await log(
    id,
    me.id,
    "access",
    active
      ? "Account reactivated"
      : "Account deactivated; signed out of all devices",
  );
  refresh();
  return { ok: true };
}

/**
 * Only for accounts with no recorded work (e.g. added by mistake). Anyone who has
 * handled orders, leads or products is deactivated instead, so the history keeps
 * their name.
 */
export async function deleteStaff(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (id === me.id) return { error: "You can't delete your own account." };
  const staff = await prisma.staff.findUnique({
    where: { id },
    select: {
      role: true,
      isActive: true,
      _count: { select: { activities: true } },
    },
  });
  if (!staff) redirect("/admin/staff");
  if (staff._count.activities > 0) {
    return {
      error:
        "This person has work in the history. Deactivate the account instead.",
    };
  }
  if (
    staff.role === "ADMIN" &&
    staff.isActive &&
    (await isLastActiveAdmin(id))
  ) {
    return { error: "This is the only active admin." };
  }
  await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "STAFF", subjectId: id },
    }),
    prisma.staff.delete({ where: { id } }),
  ]);
  redirect("/admin/staff?deleted=1");
}

/* ----------------------------------------------------------- own account */

const passwordChange = z
  .object({
    current: z.string().min(1, "Enter your current password").max(200),
    next: z
      .string()
      .min(
        MIN_PASSWORD_LENGTH,
        `Use at least ${MIN_PASSWORD_LENGTH} characters`,
      )
      .max(200, "Keep it under 200 characters"),
    confirm: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.next !== v.confirm) {
      ctx.addIssue({
        code: "custom",
        path: ["confirm"],
        message: "The two new passwords don't match",
      });
    }
    if (v.next && v.next === v.current) {
      ctx.addIssue({
        code: "custom",
        path: ["next"],
        message: "Choose a different password from the current one",
      });
    }
  });

export async function changeOwnPassword(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const me = await requireStaff({ passwordChange: true });
  const parsed = passwordChange.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const row = await prisma.staff.findUnique({
    where: { id: me.id },
    select: { passwordHash: true, email: true, username: true },
  });
  if (!row) redirect("/login");
  if (!(await verifyPassword(parsed.data.current, row.passwordHash))) {
    return { fieldErrors: { current: "That isn't your current password" } };
  }
  const own = [row.username, row.email?.split("@")[0]].filter(
    (t): t is string => Boolean(t && t.length >= 4),
  );
  const lowered = parsed.data.next.toLowerCase();
  if (own.some((t) => lowered.includes(t))) {
    return {
      fieldErrors: {
        next: "Don't use your username or email in your password",
      },
    };
  }

  await prisma.staff.update({
    where: { id: me.id },
    data: {
      passwordHash: await hashPassword(parsed.data.next),
      mustChangePassword: false,
    },
  });
  // Anyone who knew the old password is signed out; this browser stays signed in
  await deleteOtherSessions(me.id);
  await log(me.id, me.id, "password", "Changed their own password");
  if (me.mustChangePassword) redirect("/admin");
  refresh();
  return { ok: true };
}

export async function signOutOtherDevices(): Promise<Result> {
  const me = await requireStaff({ passwordChange: true });
  await deleteOtherSessions(me.id);
  refresh();
  return { ok: true };
}
