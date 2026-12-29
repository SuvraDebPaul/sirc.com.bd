// src/lib/backup/copy.ts
// A copy of the whole database in one compressed file, and putting it back. Used by the
// website (run.ts) and by the commands in scripts/backup.ts, each with its own connection.
//
// The file is gzipped text: a first line describing the tables, then every record as one
// line of JSON written by PostgreSQL itself, so amounts and dates keep their exact values.
// The last line says how many records there should be, so a cut-off file is noticed.
//
// New tables are included by themselves. Left out: sign-in sessions and attempts, the list of
// backups, and everyone's password (after a restore: `pnpm staff:create --reset`).
import { gunzipSync, gzipSync } from "node:zlib";

/** Runs one statement on a connection that is already inside a transaction. */
export type Query = (
  sql: string,
  params?: unknown[],
) => Promise<Record<string, unknown>[]>;

type Table = { name: string; columns: string[]; rows: number };
type Header = {
  sirc: 1;
  takenAt: string;
  /** The newest database change it has. */
  migration: string;
  tables: Table[];
};
export type BackupFile = {
  header: Header;
  records: number;
  /** One JSON text per record. */
  rowsOf: (table: string) => string[];
};

const NOT_COPIED = [
  "_prisma_migrations",
  "backups",
  "login_attempts",
  "staff_sessions",
];
/** Emptied by a restore as well, but not these. */
const NOT_EMPTIED = ["_prisma_migrations", "backups"];
/** Copied as an empty text. */
const SECRET = new Set(["staff.passwordHash"]);

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

async function tablesOf(query: Query) {
  const rows = await query(`
    SELECT c.table_name::text AS "table", c.column_name::text AS "column"
    FROM information_schema.columns c
    JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = current_schema() AND t.table_type = 'BASE TABLE'
      AND c.is_generated = 'NEVER'
    ORDER BY 1, c.ordinal_position`);
  const tables = new Map<string, string[]>();
  for (const { table, column } of rows as { table: string; column: string }[])
    tables.set(table, [...(tables.get(table) ?? []), column]);
  return tables;
}

async function lastMigration(query: Query) {
  const [row] = await query(`
    SELECT max(migration_name)::text AS name FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`);
  return String(row?.name ?? "");
}

/** Reads every table. Use a repeatable-read transaction, so all of it is from one moment. */
export async function takeCopy(query: Query): Promise<Buffer> {
  const header: Header = {
    sirc: 1,
    takenAt: new Date().toISOString(),
    migration: await lastMigration(query),
    tables: [],
  };
  const lines: string[] = [];
  for (const [name, columns] of await tablesOf(query)) {
    if (NOT_COPIED.includes(name)) continue;
    const list = columns.map((c) =>
      SECRET.has(`${name}.${c}`) ? `'' AS ${quote(c)}` : quote(c),
    );
    const rows = await query(
      `SELECT row_to_json(r)::text AS line FROM (SELECT ${list.join(", ")} FROM ${quote(name)}) r`,
    );
    header.tables.push({ name, columns, rows: rows.length });
    for (const r of rows) lines.push(r.line as string);
  }
  return gzipSync(
    [
      JSON.stringify(header),
      ...lines,
      JSON.stringify({ end: lines.length }),
    ].join("\n"),
  );
}

/** Opens a file and checks that all of it is there. */
export function openCopy(file: Buffer): BackupFile {
  let lines: string[];
  let header: Header;
  let end: number;
  try {
    lines = gunzipSync(file).toString("utf8").split("\n");
    header = JSON.parse(lines[0]);
    end = JSON.parse(lines[lines.length - 1]).end;
  } catch {
    throw new Error("This isn't a complete backup file.");
  }
  if (header.sirc !== 1) throw new Error("This isn't a SIRC backup file.");
  const records = header.tables.reduce((n, t) => n + t.rows, 0);
  if (end !== records || lines.length !== records + 2)
    throw new Error("Part of this backup file is missing.");
  const from = new Map<string, [number, number]>();
  let at = 1;
  for (const t of header.tables) {
    from.set(t.name, [at, at + t.rows]);
    at += t.rows;
  }
  return {
    header,
    records,
    rowsOf: (table) => lines.slice(...(from.get(table) ?? [0, 0])),
  };
}

/** Records in each table that isn't empty, leaving out the ones no backup has. */
export async function countRecords(query: Query) {
  const counts = new Map<string, number>();
  for (const name of (await tablesOf(query)).keys()) {
    if (NOT_COPIED.includes(name)) continue;
    const [row] = await query(`SELECT count(*)::int AS n FROM ${quote(name)}`);
    if (row.n) counts.set(name, Number(row.n));
  }
  return counts;
}

/**
 * Empties the database and fills it from a backup. The database may be newer than the backup
 * (new columns get their usual value) but not older. Run it in one transaction: anything that
 * doesn't fit, including a link to a missing record, throws and leaves everything as it was.
 */
export async function putBack(query: Query, copy: BackupFile) {
  const tables = await tablesOf(query);
  for (const t of copy.header.tables) {
    const has = tables.get(t.name);
    const lost = has ? t.columns.filter((c) => !has.includes(c)) : ["it"];
    if (lost.length)
      throw new Error(
        `The database has no place for ${t.name} (${lost.join(", ")}). Bring it up to date first: npx prisma migrate deploy`,
      );
  }

  // Records point at each other in every direction, so the links come off while filling
  const links = (await query(`
    SELECT rel.relname::text AS "table", con.conname::text AS name,
           pg_get_constraintdef(con.oid) AS definition
    FROM pg_constraint con JOIN pg_class rel ON rel.oid = con.conrelid
    WHERE con.contype = 'f' AND con.connamespace = current_schema()::regnamespace
  `)) as { table: string; name: string; definition: string }[];
  for (const l of links)
    await query(
      `ALTER TABLE ${quote(l.table)} DROP CONSTRAINT ${quote(l.name)}`,
    );

  const emptied = [...tables.keys()].filter((t) => !NOT_EMPTIED.includes(t));
  await query(`TRUNCATE ${emptied.map(quote).join(", ")}`);
  for (const t of copy.header.tables) {
    const rows = copy.rowsOf(t.name);
    const columns = t.columns.map(quote).join(", ");
    for (let i = 0; i < rows.length; i += 500)
      await query(
        `INSERT INTO ${quote(t.name)} (${columns}) SELECT ${columns} FROM json_populate_recordset(NULL::${quote(t.name)}, $1::json)`,
        [`[${rows.slice(i, i + 500).join(",")}]`],
      );
    const [row] = await query(
      `SELECT count(*)::int AS n FROM ${quote(t.name)}`,
    );
    if (Number(row.n) !== t.rows)
      throw new Error(`${t.name}: ${row.n} of ${t.rows} records went in.`);
  }

  // Putting the links back checks every one of them
  for (const l of links)
    await query(
      `ALTER TABLE ${quote(l.table)} ADD CONSTRAINT ${quote(l.name)} ${l.definition}`,
    );
}
