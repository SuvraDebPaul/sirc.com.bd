// prisma/seed-featured.ts
// Seeds the home-page hero slider (featured_products, max 9 slots).
//
// SUPERSEDED: manage the slider in the back office at /admin/featured. Re-running this
// script overwrites slots 1-5 and any edits made there. Kept only for a fresh database.
//
//   Preview:  pnpm tsx prisma/seed-featured.ts --dry-run
//   Run:      pnpm tsx prisma/seed-featured.ts
//
// Safe to re-run: products are matched by slug, featured rows by productId.
// Products missing from the catalogue (Megger MIT515, Testo 327-1, Fluke ii500) are
// created with a short, verified spec list; complete them later in the admin/Studio.
//
// PRICE RANGES BELOW ARE PLACEHOLDERS: set the real ranges before going live.
// priceMax is optional; leave it out for a single price.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const DRY_RUN = process.argv.includes("--dry-run");

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

type NewProduct = {
  /** Existing product whose category and brand the new one shares. */
  likeSlug: string;
  name: string;
  model: string;
  summary: string;
  features: string[];
  specs: { label: string; value: string }[];
  includes: string[];
  /** Manual names only; add links later. */
  documents: { title: string; url: string }[];
};

type Slide = {
  position: number;
  slug: string;
  priceMin: number; // BDT, placeholder
  priceMax?: number; // BDT, placeholder
  tagline: string;
  heroImage: string;
  calibrationIncluded: boolean;
  /** Up to 6 hand-picked hero tiles (keep values short). */
  highlights: { label: string; value: string }[];
  /** Only for products not yet in the catalogue. */
  create?: NewProduct;
};

const slides: Slide[] = [
  {
    position: 1,
    slug: "fluke-ti480-pro-infrared-camera",
    highlights: [
      { label: "IR resolution", value: "640 × 480" },
      { label: "Temperature range", value: "-20 to 1000 °C" },
      { label: "Thermal sensitivity", value: "≤0.05 °C (50 mK)" },
      { label: "Focus", value: "MultiSharp + LaserSharp" },
      { label: "Display", value: '3.5" touchscreen' },
      { label: "Drop tested", value: "2 m" },
    ],
    priceMin: 1_150_000,
    priceMax: 1_350_000,
    tagline: "Professional thermal imaging · Ready stock",
    heroImage: "/hero/fluke-ti480-pro.webp",
    calibrationIncluded: true,
  },
  {
    position: 2,
    slug: "megger-mit515-2-5kv-insulation-resistance-tester",
    highlights: [
      { label: "Test voltage", value: "250 V – 5 kV" },
      { label: "Resistance", value: "Up to 10 TΩ" },
      { label: "Accuracy", value: "±5% to 1 TΩ" },
      { label: "Test modes", value: "IR · DAR · PI" },
      { label: "Safety rating", value: "CAT IV 600 V" },
      { label: "Power", value: "Li-ion or mains" },
    ],
    priceMin: 550_000,
    priceMax: 750_000,
    tagline: "5 kV insulation testing · Cash on delivery",
    heroImage: "/hero/megger-mit515.webp",
    calibrationIncluded: true,
    create: {
      likeSlug: "megger-mit400-series-industrial-insulation-testers",
      name: "Megger MIT515/2 5 kV Insulation Resistance Tester",
      model: "MIT515/2",
      summary:
        "A 5 kV insulation resistance tester for motors, transformers and cables, with timed PI and DAR tests and a PI predictor.",
      features: [
        "Test voltages from 250 V to 5 kV",
        "Measures insulation resistance up to 10 TΩ",
        "IR, DAR and PI tests, with a PI predictor to shorten testing",
        "CAT IV 600 V safety rating",
        "Rechargeable Li-ion battery; also runs on mains",
      ],
      specs: [
        { label: "Test voltage", value: "250 V to 5 kV" },
        { label: "Insulation resistance", value: "Up to 10 TΩ" },
        { label: "Accuracy", value: "±5% to 1 TΩ at 5 kV" },
        { label: "Test modes", value: "IR, DAR, PI" },
        { label: "Safety rating", value: "CAT IV 600 V" },
        { label: "Power", value: "Li-ion battery or AC mains" },
      ],
      includes: [
        "MIT515/2 insulation tester",
        "Power lead",
        "3 kV test lead set, 3 × 3 m, with medium clips",
        "Fused test probe and clip lead set",
        "Control circuit test lead set",
      ],
      documents: [
        { title: "Megger MIT515/2 User Manual", url: "" },
        { title: "Megger MIT515/2 Data Sheet", url: "" },
      ],
    },
  },
  {
    position: 3,
    slug: "testo-327-1-flue-gas-analyzer-kit",
    highlights: [
      { label: "O₂ range", value: "0 – 21 vol.%" },
      { label: "O₂ accuracy", value: "±0.2 vol.%" },
      { label: "CO range", value: "0 – 4000 ppm" },
      { label: "Flue gas temperature", value: "-40 to 600 °C" },
      { label: "Draught", value: "±40 hPa" },
      { label: "Calculates", value: "Efficiency (η)" },
    ],
    priceMin: 160_000,
    priceMax: 210_000,
    tagline: "Boiler & burner checks · Complete kit",
    heroImage: "/hero/testo-327-1-kit.webp",
    calibrationIncluded: false,
    create: {
      likeSlug: "testo-310-flue-gas-analyzer",
      name: "Testo 327-1 Flue Gas Analyzer Kit",
      model: "327-1",
      summary:
        "A flue gas analyser kit for servicing boilers and burners: O₂, CO, flue gas temperature, draught and efficiency on one display.",
      features: [
        "O₂ 0 to 21 vol.%, accuracy ±0.2 vol.%",
        "CO 0 to 4000 ppm",
        "Flue gas temperature -40 °C to 600 °C",
        "Draught measurement ±40 hPa",
        "Calculates combustion efficiency",
      ],
      specs: [
        { label: "O₂ range", value: "0 to 21 vol.%" },
        { label: "O₂ accuracy", value: "±0.2 vol.%" },
        { label: "O₂ resolution", value: "0.1 vol.%" },
        { label: "O₂ response time (t90)", value: "30 s" },
        { label: "CO range", value: "0 to 4000 ppm" },
        { label: "CO resolution", value: "1 ppm" },
        { label: "Temperature range", value: "-40 °C to 600 °C" },
        { label: "Draught range", value: "±40 hPa" },
        { label: "Calculated values", value: "Efficiency (η)" },
      ],
      includes: [
        "Testo 327-1 analyser",
        "Flue gas probe with hose",
        "Carrying case",
        "Mains power supply",
        "Carrying strap",
      ],
      documents: [
        { title: "Testo 327-1 Instruction Manual", url: "" },
        { title: "Testo 327-1 Data Sheet", url: "" },
      ],
    },
  },
  {
    position: 4,
    slug: "fluke-ii500-acoustic-imager",
    highlights: [
      { label: "Frequency", value: "2 – 52 kHz" },
      { label: "Detection distance", value: "0.5 – 50 m" },
      { label: "Field of view", value: "63°" },
      { label: "Microphones", value: "64 MEMS" },
      { label: "Display", value: '7" touchscreen' },
      { label: "Visual camera", value: "640 × 480" },
    ],
    priceMin: 950_000,
    priceMax: 1_250_000,
    tagline: "Find compressed-air leaks fast",
    heroImage: "/hero/fluke-ii500.webp",
    calibrationIncluded: false,
    create: {
      likeSlug: "fluke-ii915-acoustic-imager",
      name: "Fluke ii500 Acoustic Imager",
      model: "ii500",
      summary:
        "An acoustic imager that pinpoints compressed air, gas and vacuum leaks and overlays them on a live camera image.",
      features: [
        "Frequency band 2 kHz to 52 kHz, user selectable",
        "Detects leaks from 0.5 m to 50 m",
        "64 MEMS microphones, 63° field of view",
        "SoundMap on a 7-inch touchscreen",
        "LeakQ leak-size rating with level and distance on screen",
      ],
      specs: [
        { label: "Frequency range", value: "2 kHz to 52 kHz" },
        { label: "Detection distance", value: "0.5 m to 50 m" },
        { label: "Field of view", value: "63° ±5°" },
        { label: "Microphones", value: "64 digital MEMS" },
        { label: "Display", value: "7-inch LCD touchscreen" },
        { label: "Visual camera", value: "640 × 480" },
      ],
      includes: [
        "Fluke ii500 acoustic imager",
        "Rugged Li-ion smart battery pack",
        "AC power supply and battery charger with universal adapters",
        "USB cable",
        "Rugged hard carrying case",
        "Adjustable hand strap and neck strap",
        "Sensor array protection cover",
      ],
      documents: [
        { title: "Fluke ii500 Product Manual", url: "" },
        { title: "Fluke ii500 Data Sheet", url: "" },
      ],
    },
  },
  {
    position: 5,
    slug: "testo-160-iaq-wifi-data-logger-with-display",
    highlights: [
      { label: "Temperature", value: "0 – 50 °C, ±0.5 °C" },
      { label: "Humidity", value: "0 – 100 %RH" },
      { label: "CO₂", value: "0 – 5000 ppm" },
      { label: "Air pressure", value: "600 – 1100 mbar" },
      { label: "Wi-Fi radio range", value: "100 m" },
      { label: "Memory", value: "32,000 readings" },
    ],
    priceMin: 65_000,
    priceMax: 90_000,
    tagline: "WiFi monitoring for labs & warehouses",
    heroImage: "/hero/testo-160-loggers.png",
    calibrationIncluded: false,
  },
];

async function ensureProduct(slide: Slide) {
  const found = await prisma.product.findUnique({
    where: { slug: slide.slug },
    select: { id: true, name: true },
  });
  if (found) return found;
  if (!slide.create) throw new Error(`Product not found: ${slide.slug}`);

  const like = await prisma.product.findUnique({
    where: { slug: slide.create.likeSlug },
    select: { categoryId: true, brandId: true },
  });
  if (!like)
    throw new Error(`Reference product not found: ${slide.create.likeSlug}`);

  const { likeSlug: _, ...data } = slide.create;
  if (DRY_RUN) return { id: "(new)", name: `${data.name} (would create)` };
  return prisma.product.create({
    data: {
      ...data,
      slug: slide.slug,
      categoryId: like.categoryId,
      brandId: like.brandId,
      status: "ACTIVE",
      stockStatus: "ON_ORDER",
      accessories: [],
    },
    select: { id: true, name: true },
  });
}

async function main() {
  if (slides.length > 9)
    throw new Error("The hero slider holds at most 9 products.");
  for (const s of slides)
    if (s.priceMax != null && s.priceMax < s.priceMin)
      throw new Error(`${s.slug}: priceMax is lower than priceMin`);

  for (const slide of slides) {
    const product = await ensureProduct(slide);
    console.log(
      `#${slide.position}  ${product.name}  ৳${slide.priceMin.toLocaleString("en-IN")}${slide.priceMax ? ` – ৳${slide.priceMax.toLocaleString("en-IN")}` : ""}`,
    );
    if (DRY_RUN) continue;

    const data = {
      position: slide.position,
      priceMin: slide.priceMin,
      priceMax: slide.priceMax ?? null,
      tagline: slide.tagline,
      heroImage: slide.heroImage,
      calibrationIncluded: slide.calibrationIncluded,
      highlights: slide.highlights.slice(0, 6),
      active: true,
    };
    // Free the slot first if another product holds it (position is unique).
    await prisma.featuredProduct.deleteMany({
      where: { position: slide.position, NOT: { productId: product.id } },
    });
    await prisma.featuredProduct.upsert({
      where: { productId: product.id },
      create: { productId: product.id, ...data },
      update: data,
    });
  }
  console.log(
    DRY_RUN ? "Dry run, nothing written." : "Featured products seeded.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
