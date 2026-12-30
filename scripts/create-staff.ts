// scripts/create-staff.ts
// Create a back-office account, or reset an existing account's password.
//
//   pnpm staff:create --username YourName --name "Your Name" --role ADMIN
//   pnpm staff:create --username YourName --email you@example.com --name "Your Name"
//   pnpm staff:create --username YourName --reset      (new password, signs out everywhere)
//
// An account needs a username, an email, or both; either can be used to sign in.
//
// The password is typed at a hidden prompt (or read from STAFF_PASSWORD), never passed
// on the command line, so it doesn't end up in shell history.
import "dotenv/config";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import {
  normalizeUsername,
  USERNAME_HINT,
  USERNAME_PATTERN,
} from "../src/lib/auth/identity";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/auth/password";

const { values: args } = parseArgs({
  options: {
    username: { type: "string" },
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "STAFF" },
    reset: { type: "boolean", default: false },
  },
});

function askHidden(question: string) {
  return new Promise<string>((resolve) => {
    const rl = createInterface({
      input: stdin,
      output: stdout,
      terminal: true,
    });
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })
      ._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput =
      (s: string) => {
        write.call(rl, s.startsWith(question) ? question : "");
      };
    rl.question(question, (answer) => {
      rl.close();
      stdout.write("\n");
      resolve(answer);
    });
  });
}

async function readPassword() {
  if (process.env.STAFF_PASSWORD) return process.env.STAFF_PASSWORD;
  const first = await askHidden("Password: ");
  const second = await askHidden("Repeat password: ");
  if (first !== second) throw new Error("Passwords do not match.");
  return first;
}

async function main() {
  const username = args.username ? normalizeUsername(args.username) : undefined;
  const email = args.email?.trim().toLowerCase() || undefined;
  if (!username && !email)
    throw new Error("Pass --username, --email, or both.");
  if (username && !USERNAME_PATTERN.test(username)) {
    throw new Error(`--username: ${USERNAME_HINT}`);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Pass a valid --email.");
  }
  const role = args.role?.toUpperCase();
  if (role !== "ADMIN" && role !== "STAFF") {
    throw new Error("--role must be ADMIN or STAFF.");
  }
  const label = username ?? email;

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    // The connection closes while the password is typed, and a far-away database takes
    // longer to open again than the usual 2 seconds
    transactionOptions: { maxWait: 30_000, timeout: 60_000 },
  });
  try {
    const matches = await prisma.staff.findMany({
      where: {
        OR: [
          ...(username ? [{ username }] : []),
          ...(email ? [{ email }] : []),
        ],
      },
      select: { id: true },
    });
    if (matches.length > 1) {
      throw new Error("The username and email belong to different accounts.");
    }
    const existing = matches[0];
    if (existing && !args.reset) {
      throw new Error(
        `${label} already exists. Use --reset to set a new password.`,
      );
    }
    if (!existing && args.reset) throw new Error(`No account for ${label}.`);
    const name = args.name?.trim();
    if (!existing && !name) throw new Error("Pass --name.");

    const password = await readPassword();
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    const passwordHash = await hashPassword(password);

    if (existing) {
      await prisma.$transaction([
        prisma.staff.update({
          where: { id: existing.id },
          data: { passwordHash, isActive: true, mustChangePassword: false },
        }),
        prisma.staffSession.deleteMany({ where: { staffId: existing.id } }),
      ]);
      console.log(`Password reset for ${label}; existing sessions signed out.`);
    } else {
      await prisma.staff.create({
        data: {
          username: username ?? null,
          email: email ?? null,
          name: name ?? label ?? "",
          role,
          passwordHash,
        },
      });
      console.log(`Created ${role} account for ${label}. Sign in at /login.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
