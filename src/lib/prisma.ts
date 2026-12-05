// src/lib/prisma.ts
// One Prisma client per server process. `server-only` makes the build fail
// if a client component ever imports this file (it would leak DATABASE_URL).
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const createClient = () =>
  new PrismaClient({
    // Pooled Neon URL at runtime; the CLI uses DIRECT_URL via prisma.config.ts
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

// In dev, hot reload re-runs this module; reuse the client instead of opening new pools
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createClient>;
};

// After `prisma generate` the client class is reloaded; a client built from the old
// class doesn't know new columns, so only reuse one made by the current class.
const cached = globalForPrisma.prisma;
export const prisma = cached instanceof PrismaClient ? cached : createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
