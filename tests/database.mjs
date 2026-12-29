// tests/database.mjs
// Runs something against a throwaway copy of the database on this PC, and removes the copy
// afterwards. Refuses any other database. Emails, uploads and the live site stay out of
// reach: every other value of .env is blank in there.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");
const BIN = process.env.PG_BIN ?? "C:/Program Files/PostgreSQL/19/bin/";

const readEnv = () =>
  Object.fromEntries(
    fs
      .readFileSync(path.join(root, ".env"), "utf8")
      .split(/\r?\n/)
      .filter((line) => /^[A-Z_0-9]+=/.test(line))
      .map((line) => {
        const at = line.indexOf("=");
        const value = line.slice(at + 1).replace(/^["']|["']$/g, "");
        return [line.slice(0, at), value];
      }),
  );

const login = (url) => ({
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || "5432",
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: url.pathname.slice(1),
});

const copy = (from, to) =>
  new Promise((done, failed) => {
    const dump = spawn(`${BIN}pg_dump`, ["--no-owner", "--no-acl"], {
      env: login(from),
    });
    const load = spawn(`${BIN}psql`, ["-q", "-v", "ON_ERROR_STOP=1"], {
      env: login(to),
      stdio: ["pipe", "ignore", "pipe"],
    });
    dump.stdout.pipe(load.stdin);
    let problem = "";
    for (const program of [dump, load]) {
      program.on("error", failed);
      program.stderr.on("data", (text) => {
        problem += text;
      });
    }
    load.on("exit", (code) =>
      code
        ? failed(new Error(`Copy failed: ${problem.slice(0, 300)}`))
        : done(),
    );
  });

/** Starts a TypeScript file with the copy as its database. Gives its exit code. */
export const runFile = (file, tsconfig, env, args = []) =>
  new Promise((done) => {
    const child = spawn(
      process.execPath,
      [
        path.join(root, "node_modules/tsx/dist/cli.mjs"),
        "--conditions=react-server",
        "--tsconfig",
        tsconfig,
        file,
        ...args,
      ],
      { env, stdio: "inherit", cwd: root },
    );
    child.on("exit", (code) => done(code ?? 1));
  });

/** Hands `work` the environment to run in, then removes the copy whatever happened. */
export async function withCopy(work) {
  const env = readEnv();
  const source = new URL(env.DATABASE_URL);
  if (!["localhost", "127.0.0.1"].includes(source.hostname))
    throw new Error("DATABASE_URL isn't the database on this PC. Stopped.");

  const name = `sirc_test_${process.pid}_${Date.now()}`;
  const target = new URL(source);
  target.pathname = `/${name}`;
  const main = new URL(source);
  main.pathname = "/postgres";
  const run = async (sql) => {
    const client = new pg.Client({ connectionString: main.href });
    await client.connect();
    await client.query(sql);
    await client.end();
  };

  await run(`CREATE DATABASE ${name}`);
  try {
    await copy(source, target);
    const blank = Object.fromEntries(Object.keys(env).map((key) => [key, ""]));
    return await work({
      ...process.env,
      ...blank,
      DATABASE_URL: target.href,
      DIRECT_URL: target.href,
      // Made-up, so picture links can be read and signed; nothing is sent (see stubs)
      CLOUDINARY_CLOUD_NAME: "x",
      CLOUDINARY_API_KEY: "x",
      CLOUDINARY_API_SECRET: "x",
    });
  } finally {
    await run(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  }
}
