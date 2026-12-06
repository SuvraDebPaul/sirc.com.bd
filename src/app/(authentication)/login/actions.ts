// src/app/(authentication)/login/actions.ts
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { signInLookup } from "@/lib/auth/identity";
import { timingDummy, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { requestInfo } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";

export type LoginState = { error?: string; login?: string };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_IP = 10;
const MAX_FAILS_PER_ACCOUNT = 5;

const schema = z.object({
  /** Username or email */
  login: z.string().trim().toLowerCase().min(1).max(200),
  password: z.string().min(1).max(200),
  next: z.string().max(500).optional(),
});

/** Only same-site admin paths, so `next` can't send anyone off-site. */
const safeNext = (next?: string) =>
  next && /^\/admin(\/|$|\?)/.test(next) && !next.startsWith("//")
    ? next
    : "/admin";

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  const login = String(formData.get("login") ?? "").slice(0, 200);
  if (!parsed.success) {
    return { error: "Enter your username or email, and your password.", login };
  }
  // Failed attempts are counted per typed username/email (column "email")
  const typed = parsed.data.login;

  const { ipHash } = await requestInfo();
  const since = new Date(Date.now() - WINDOW_MS);
  const [ipFails, accountFails] = await Promise.all([
    prisma.loginAttempt.count({
      where: { ipHash, success: false, createdAt: { gte: since } },
    }),
    prisma.loginAttempt.count({
      where: {
        email: typed,
        success: false,
        createdAt: { gte: since },
      },
    }),
  ]);
  if (ipFails >= MAX_FAILS_PER_IP || accountFails >= MAX_FAILS_PER_ACCOUNT) {
    return {
      error: "Too many attempts. Please wait 15 minutes and try again.",
      login,
    };
  }

  const staff = await prisma.staff.findUnique({
    where: signInLookup(typed),
    select: {
      id: true,
      passwordHash: true,
      isActive: true,
      mustChangePassword: true,
    },
  });
  // Always run one hash check so response time doesn't reveal which accounts exist
  const ok = await verifyPassword(
    parsed.data.password,
    staff?.passwordHash ?? (await timingDummy()),
  );
  const success = Boolean(staff?.isActive && ok);

  await prisma.loginAttempt.create({
    data: { ipHash, email: typed, success },
  });
  if (!staff || !success) {
    return { error: "Username/email or password is incorrect.", login };
  }

  await createSession(staff.id);
  // Signed in with a temporary password: choose their own before anything else
  redirect(
    staff.mustChangePassword ? "/admin/account" : safeNext(parsed.data.next),
  );
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
