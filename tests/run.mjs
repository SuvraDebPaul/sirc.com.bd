// tests/run.mjs
// pnpm test            every test
// pnpm test sales      only files with "sales" in their path
// Each file gets its own throwaway copy of the database, a few at a time.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { withCopy } from "./database.mjs";

const root = path.resolve(import.meta.dirname, "..");
const AT_ONCE = 4;
// Only for one that hangs: the slowest takes 40 s, or twice that on a busy computer
const LIMIT = 180_000;

const only = process.argv.slice(2);
const files = fs
  .readdirSync(import.meta.dirname, { recursive: true })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith(".test.ts"))
  .filter((file) => !only.length || only.some((word) => file.includes(word)))
  .sort();

const run = (file) =>
  withCopy(
    (env) =>
      new Promise((done) => {
        const child = spawn(
          process.execPath,
          [
            "--no-deprecation",
            "node_modules/tsx/dist/cli.mjs",
            // tests/browser is about screens, which run with React's browser version
            ...(file.startsWith("browser/")
              ? ["--tsconfig", "tests/browser/tsconfig.json"]
              : [
                  "--conditions=react-server",
                  "--tsconfig",
                  "tests/tsconfig.json",
                ]),
            `tests/${file}`,
          ],
          { cwd: root, env: { ...env, NODE_OPTIONS: "--no-deprecation" } },
        );
        let text = "";
        const read = (part) => {
          text += part;
        };
        child.stdout.on("data", read);
        child.stderr.on("data", read);
        const stop = setTimeout(() => {
          text += "  ✗ took too long\n";
          child.kill();
        }, LIMIT);
        child.on("exit", (code) => {
          clearTimeout(stop);
          done({ ok: code === 0, text });
        });
      }),
  ).catch((error) => ({ ok: false, text: `  ✗ ${error.message}\n` }));

const waiting = [...files];
const bad = [];
const started = Date.now();
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let file = waiting.shift(); file; file = waiting.shift()) {
      const result = await run(file);
      console.log(`${result.ok ? "✓" : "✗"} ${file}\n${result.text.trimEnd()}`);
      if (!result.ok) bad.push(file);
    }
  }),
);

const seconds = Math.round((Date.now() - started) / 1000);
console.log(
  bad.length
    ? `\n${bad.length} of ${files.length} files failed: ${bad.join(", ")} (${seconds} s)`
    : `\nAll ${files.length} files passed (${seconds} s)`,
);
process.exit(bad.length ? 1 : 0);
