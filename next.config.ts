import type { NextConfig } from "next";

/**
 * Pages of the previous website (sirc.com.bd until December 2026) and where they live now,
 * so old links and Google results keep working. Permanent (308).
 */
const OLD_PAGES: [from: string, to: string][] = [
  ["/rfq", "/request-quote"],
  ["/corporate", "/request-quote"],
  ["/cart", "/basket"],
  ["/brands", "/products"],
  ["/credits", "/about"],
  ["/account/:path*", "/track"],
  ["/wishlist", "/products"],
  ["/register", "/"],
  ["/forgot-password", "/"],
  ["/verify-email", "/"],
  // Brands we don't list any more, then the ones we do
  [
    "/brands/:slug(yokogawa|leica|seaward|norbar|honeywell|additel|elcometer)",
    "/products",
  ],
  ["/brands/:slug", "/brand/:slug"],
  ["/services/inspection", "/solutions/metal-weld-coating"],
  ["/services/thermographic-survey", "/services/thermography"],
  ["/services/electrical-calibration", "/services/calibration"],
  ["/industries/textiles-and-rmg", "/industries/textile-rmg"],
  ["/industries/pharmaceutical", "/industries/healthcare-pharma"],
  ["/industries/power-and-energy", "/industries/power-utilities"],
  ["/industries/oil-gas-and-chemical", "/industries/oil-gas"],
  ["/industries/construction-and-infrastructure", "/industries/construction"],
  ["/industries/food-and-beverage", "/industries/food-beverage"],
  ["/category/electrical-tools", "/category/electrical"],
  ["/category/energy", "/category/power-energy"],
  ["/category/fault-testing", "/category/fault-testing-diagnostics"],
  ["/category/hvac", "/category/hvac-clean-rooms"],
  [
    "/category/insulation-resistance-and-battery",
    "/category/insulation-resistance-battery",
  ],
  ["/category/lightning-protection-system", "/solutions/lightning-protection"],
  ["/category/mechanical", "/category/mechanical-maintenance"],
  ["/category/solar-energy", "/category/renewable-energy"],
  ["/category/temperature", "/category/temperature-meters"],
  ["/category/transformer", "/category/transformer-relay-testing"],
  ["/category/education", "/category/education-research"],
  [
    "/category/:slug(cleaning-and-supplies|construction-supply|drone-solutions|garden-tools|hand-tools|industrial-safety|machines|measuring-and-marking|power-tools|safety-tools)",
    "/products",
  ],
  [
    "/product/:slug(insulation-resistance-tester-5kv|insulation-tester-1-kv)",
    "/category/insulation-resistance-battery/insulation-resistance-testers",
  ],
  [
    "/product/earth-resistance-tester-4-wire",
    "/category/insulation-resistance-battery/earth-ground-resistance-testers",
  ],
  [
    "/product/infrared-thermal-imaging-camera",
    "/category/temperature-meters/thermal-imaging-cameras",
  ],
  [
    "/product/digital-clamp-meter-1000a-trms",
    "/category/electrical/clamp-meters",
  ],
  [
    "/product/true-rms-digital-multimeter",
    "/category/electrical/digital-multimeters",
  ],
  [
    "/product/dry-block-temperature-calibrator",
    "/category/calibration/temperature-calibrators",
  ],
  [
    "/product/digital-pressure-calibrator",
    "/category/calibration/pressure-calibrators",
  ],
  [
    "/product/underground-cable-fault-locator",
    "/category/fault-testing-diagnostics/cable-fault-location",
  ],
  [
    "/product/three-phase-power-quality-analyser",
    "/category/power-energy/power-quality-analyzers",
  ],
  [
    "/product/three-phase-energy-analyser",
    "/category/power-energy/power-energy-loggers",
  ],
  [
    "/product/sound-level-meter-type-2",
    "/category/hvac-clean-rooms/sound-level-meters",
  ],
  [
    "/product/:slug(temperature-humidity-data-logger|anemometer-hot-wire-probe)",
    "/category/hvac-clean-rooms",
  ],
  [
    "/product/transformer-turns-ratio-tester",
    "/category/transformer-relay-testing",
  ],
  [
    "/product/:slug(portable-multi-gas-detector|ultrasonic-thickness-gauge|rotary-torque-wrench-calibrator|laser-distance-meter-100m|solar-irradiance-meter)",
    "/products",
  ],
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        // The header's menus: kept by the browser for five minutes, then refreshed in the background
        source: "/api/menu",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Ready-made pictures: kept by the browser for a week, then refreshed in the background
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
    ];
  },
  async redirects() {
    return OLD_PAGES.map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
  images: {
    // Widths a photo is offered in. Few of them: every width is another copy for Cloudinary to
    // make (its free plan counts them), and the list is repeated for each photo on a page.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
  },
  experimental: {
    agentFeedback: true,
    // Unknown addresses get app/global-not-found.tsx, a page of its own
    globalNotFound: true,
    // Publishing always reads everything afresh. Otherwise what was read for the version before
    // could stay, also after the database was changed or replaced without the back office.
    durableUseCacheEntries: false,
  },
  cacheComponents: true,
  cacheLife: {
    // Everything the website shows is refreshed when it's saved, so nothing needs a look
    // "just in case". The built-in 30 days would ask the database about each of the ~2,500
    // pages at a moment of its own, waking it for five minutes every time.
    max: { stale: 300, revalidate: 360 * 86_400, expire: 365 * 86_400 },
  },
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
