// prisma/backup.ts
// Backups from the command line. They work without the website, so also when it's down.
//
//   pnpm backup:save                     copy the database to a file in backups/
//   pnpm backup:list                     the nightly backups of the live site
//   pnpm backup:fetch                    download the newest of them to backups/
//   pnpm backup:fetch <name>             or another one from the list
//   pnpm backup:restore <file>           fill an empty database from a file
//   pnpm backup:restore <file> --replace     throw away what's in it first (a copy of
//                                            that is saved in backups/ before anything)
//
// save and restore use DIRECT_URL (or DATABASE_URL) from .env. A restore into a database
// that isn't on this computer also needs --live. The database must have its tables already:
// npx prisma migrate deploy. Passwords aren't in a backup: afterwards, set one with
// pnpm staff:create --username YourName --reset
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import pg from "pg";
import {
  type BackupFile,
  countRecords,
  openCopy,
  putBack,
  type Query,
  takeCopy,
} from "../src/lib/backup/copy";
import { backupFileName, formatSize } from "../src/lib/backup/keep";
import {
  getPrivateData,
  listPrivateData,
  UPLOAD_FOLDERS,
} from "../src/lib/images/cloudinary";

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    replace: { type: "boolean", default: false },
    live: { type: "boolean", default: false },
  },
});
const [command, name] = positionals;
const LIVE = `${UPLOAD_FOLDERS.backups}/live`;

function database() {
  const address = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!address) throw new Error("There's no DATABASE_URL in .env.");
  const { hostname, pathname } = new URL(address);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  return {
    client: new pg.Client({ connectionString: address }),
    local,
    label: `${pathname.slice(1)} (${local ? "on this computer" : "online"})`,
  };
}

function keepFile(data: Buffer, file: string) {
  mkdirSync("backups", { recursive: true });
  const path = join("backups", file);
  writeFileSync(path, data, { flag: "wx" });
  return path;
}

async function transaction<T>(
  client: pg.Client,
  begin: string,
  run: (query: Query) => Promise<T>,
) {
  await client.query(begin);
  try {
    const result = await run(
      async (sql, params) => (await client.query(sql, params)).rows,
    );
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }
}

async function save(client: pg.Client) {
  const data = await transaction(
    client,
    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY",
    takeCopy,
  );
  const { records } = openCopy(data);
  // Seconds too, so two in one minute don't clash
  const file = backupFileName(new Date()).replace(
    ".gz",
    `${String(new Date().getSeconds()).padStart(2, "0")}.gz`,
  );
  return `${keepFile(data, file)}, ${records} records, ${formatSize(data.length)}`;
}

async function restore(path: string) {
  const copy: BackupFile = openCopy(readFileSync(path));
  const db = database();
  if (!db.local && !args.live)
    throw new Error(
      `This would restore into ${db.label}. If that's what you want, add --live.`,
    );
  await db.client.connect();
  try {
    const query: Query = async (sql, params) =>
      (await db.client.query(sql, params)).rows;
    const counts = await countRecords(query);
    // Settings and document numbers can be there from the start; people and papers can't
    const used = ["staff", "customers", "products", "orders", "quotations"]
      .map((t) => [t, counts.get(t) ?? 0] as const)
      .filter(([, n]) => n);
    if (used.length && !args.replace)
      throw new Error(
        `The database ${db.label} isn't empty: ${used.map(([t, n]) => `${n} ${t}`).join(", ")}. To replace all of it, add --replace.`,
      );
    if (counts.size)
      console.log(`Saved what's there now: ${await save(db.client)}`);
    await transaction(db.client, "BEGIN", (q) => putBack(q, copy));
    console.log(
      `Restored ${copy.records} records of ${copy.header.takenAt} into ${db.label}.`,
    );
    console.log(
      "Next: set your password (pnpm staff:create --username YourName --reset), sign in, and save Settings once so the website shows the restored data.",
    );
  } finally {
    await db.client.end();
  }
}

async function main() {
  if (command === "save") {
    const db = database();
    await db.client.connect();
    try {
      console.log(`${db.label}: ${await save(db.client)}`);
    } finally {
      await db.client.end();
    }
  } else if (command === "list" || command === "fetch") {
    const files = await listPrivateData(LIVE);
    if (command === "list") {
      for (const f of files)
        console.log(basename(f.publicId), formatSize(f.size));
      if (!files.length) console.log("The live site has no backups yet.");
      return;
    }
    const wanted = name
      ? files.find((f) => basename(f.publicId) === name)
      : files[0];
    if (!wanted)
      throw new Error("Not found. See the names with: pnpm backup:list");
    const data = await getPrivateData(wanted.publicId);
    const { records } = openCopy(data);
    console.log(
      `${keepFile(data, basename(wanted.publicId))}, ${records} records`,
    );
  } else if (command === "restore" && name) {
    await restore(name);
  } else {
    throw new Error("Use save, list, fetch or restore <file>.");
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exitCode = 1;
});
