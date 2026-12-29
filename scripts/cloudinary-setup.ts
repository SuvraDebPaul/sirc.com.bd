// scripts/cloudinary-setup.ts
// Prepares the Cloudinary account and moves local images into it. Safe to re-run.
//
//   pnpm images:setup --dry-run     show what would happen
//   pnpm images:setup               do it
//
// 1. Creates the base folders: sirc/products, hero, blog, solutions, brands, site.
// 2. Uploads home-slider images still served from /public (e.g. /hero/fluke-ti480-pro.webp)
//    to sirc/hero/{product}-{id} and points the slide at the Cloudinary copy.
//    The local files are left in place; delete them once the slider looks right.
//
// Runs with the react-server condition (see package.json) so it can share the app's
// signing code in src/lib/images/cloudinary.ts.
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import {
  createUploadTicket,
  UPLOAD_FOLDERS,
} from "../src/lib/images/cloudinary";

const DRY_RUN = process.argv.includes("--dry-run");
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
  process.env;
if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  throw new Error("Add the CLOUDINARY_* keys to .env first.");
}
const auth = `Basic ${Buffer.from(`${CLOUDINARY_API_KEY}:${CLOUDINARY_API_SECRET}`).toString("base64")}`;
const api = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}`;

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".avif": "image/avif",
};

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

async function createFolders() {
  for (const folder of Object.values(UPLOAD_FOLDERS)) {
    if (DRY_RUN) {
      console.log(`folder  ${folder}  (would create if missing)`);
      continue;
    }
    // Creating an existing folder is a no-op
    const res = await fetch(`${api}/folders/${folder}`, {
      method: "POST",
      headers: { Authorization: auth },
    });
    console.log(
      `folder  ${folder}  ${res.ok ? "ok" : `failed (${res.status})`}`,
    );
  }
}

async function moveHeroImages() {
  const slides = await prisma.heroSlide.findMany({
    where: { image: { startsWith: "/" } },
    orderBy: { position: "asc" },
    select: { id: true, position: true, image: true, title: true },
  });
  if (!slides.length) console.log("hero    nothing to move");

  for (const slide of slides) {
    const file = path.join(process.cwd(), "public", slide.image);
    const label = `hero    #${slide.position} ${slide.image}`;
    const name =
      slide.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "slide";
    if (DRY_RUN) {
      console.log(`${label}  -> ${UPLOAD_FOLDERS.hero}/${name}-…`);
      continue;
    }
    const ticket = createUploadTicket({
      folder: UPLOAD_FOLDERS.hero,
      name,
      tags: ["hero"],
    });
    if (!ticket) throw new Error("Cloudinary is not configured.");
    const bytes = await readFile(file);
    const body = new FormData();
    for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
    body.append(
      "file",
      new Blob([bytes], {
        type: MIME[path.extname(file).toLowerCase()] ?? "image/png",
      }),
      path.basename(file),
    );
    const res = (await (
      await fetch(ticket.url, { method: "POST", body })
    ).json()) as { secure_url?: string; error?: { message: string } };
    if (!res.secure_url) {
      console.log(`${label}  failed: ${res.error?.message ?? "unknown"}`);
      continue;
    }
    // Only replace the link if nobody changed the slide meanwhile
    await prisma.heroSlide.updateMany({
      where: { id: slide.id, image: slide.image },
      data: { image: res.secure_url },
    });
    console.log(`${label}  -> uploaded`);
  }
}

async function main() {
  await createFolders();
  await moveHeroImages();
  console.log(DRY_RUN ? "Dry run, nothing changed." : "Done.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
