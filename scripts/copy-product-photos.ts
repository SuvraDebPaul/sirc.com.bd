// scripts/copy-product-photos.ts
// Copies product photos that still link to another website into our Cloudinary account,
// then points each photo at its copy. Safe to re-run: photos already on Cloudinary are skipped.
//
//   pnpm images:copy --dry-run     count what would be copied
//   pnpm images:copy               copy everything
//   pnpm images:copy --limit 20    copy the first 20 (a quick test)
//
// Run it after `prisma db seed`: the seed links photos straight to the source site.
// Files go to sirc/products/{brand}/{product}/{product}-{id}, exactly like photos uploaded
// in the back office, so they can be reordered and deleted there as usual.
//
// Cloudinary downloads each photo itself; if the source site refuses it, the photo is
// downloaded here and uploaded instead. Photos that fail both ways are listed in
// docs/data/photo-copy-failures.json and keep their old link (run again to retry).
//
// Runs with the react-server condition (see package.json) so it can share the app's
// signing code in src/lib/images/cloudinary.ts.
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import {
  cloudinaryConfigured,
  createUploadTicket,
  productFolder,
} from "../src/lib/images/cloudinary";

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    limit: { type: "string" },
  },
});
if (!cloudinaryConfigured()) {
  throw new Error("Add the CLOUDINARY_* keys to .env first.");
}

const CONCURRENCY = 4;
const REPORT = "docs/data/photo-copy-failures.json";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type Uploaded = { secure_url: string; public_id: string; bytes: number };

async function upload(file: string | Blob, folder: string, name: string) {
  const ticket = createUploadTicket({
    folder,
    name,
    tags: ["products", "copied"],
  });
  if (!ticket) throw new Error("Cloudinary is not configured");
  const body = new FormData();
  for (const [k, v] of Object.entries(ticket.fields)) body.set(k, v);
  body.set("file", file);
  const res = await fetch(ticket.url, { method: "POST", body });
  const json = (await res.json()) as Partial<Uploaded> & {
    error?: { message: string };
  };
  if (!res.ok || !json.secure_url || !json.public_id) {
    throw new Error(json.error?.message ?? `upload HTTP ${res.status}`);
  }
  return json as Uploaded;
}

async function download(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`download HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) {
    throw new Error(`not an image (${type || "no content type"})`);
  }
  return new Blob([await res.arrayBuffer()], { type });
}

async function main() {
  const limit = args.limit ? Number(args.limit) : undefined;
  const rows = await prisma.productImage.findMany({
    where: { NOT: { url: { startsWith: "https://res.cloudinary.com/" } } },
    select: {
      id: true,
      url: true,
      product: { select: { slug: true, brand: { select: { slug: true } } } },
    },
    orderBy: [{ productId: "asc" }, { sortOrder: "asc" }],
    take: limit,
  });
  console.log(`${rows.length} photo(s) link to other sites.`);
  if (args["dry-run"] || !rows.length) return;

  const failures: {
    id: string;
    product: string;
    url: string;
    error: string;
  }[] = [];
  let copied = 0;
  let viaDownload = 0;
  let bytes = 0;

  async function copy(row: (typeof rows)[number]) {
    const { slug } = row.product;
    // Scraped links can contain "&amp;" where the address has a plain "&"
    const source = new URL(row.url.replaceAll("&amp;", "&")).href;
    const folder = productFolder(row.product.brand?.slug ?? null, slug);
    let file: Uploaded;
    try {
      file = await upload(source, folder, slug);
    } catch (first) {
      try {
        file = await upload(await download(source), folder, slug);
        viaDownload++;
      } catch (second) {
        failures.push({
          id: row.id,
          product: slug,
          url: row.url,
          error: `${(first as Error).message} / ${(second as Error).message}`,
        });
        return;
      }
    }
    await prisma.productImage.update({
      where: { id: row.id },
      data: { url: file.secure_url, publicId: file.public_id },
    });
    bytes += file.bytes;
    if (++copied % 100 === 0) console.log(`  ${copied} copied`);
  }

  const queue = [...rows];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) await copy(row);
    }),
  );

  mkdirSync("docs/data", { recursive: true });
  writeFileSync(REPORT, `${JSON.stringify(failures, null, 2)}\n`);
  console.log(
    `Copied ${copied} (${viaDownload} downloaded first), ${(bytes / 1048576).toFixed(1)} MB.`,
  );
  console.log(
    failures.length
      ? `${failures.length} failed, listed in ${REPORT}. Run again to retry them.`
      : "No failures.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
