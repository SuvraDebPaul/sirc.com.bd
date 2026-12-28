// prisma/seed-demo.ts
// Fills the LOCAL database with a year of made-up business, to judge the back office with
// real-looking pages. It adds rows only: no table is created, changed or removed. It refuses
// to run against anything but a database on this computer.
//
//   pnpm demo:seed                   add the demo data (only when there's none yet)
//   pnpm demo:clear                  empty those tables again, and put settings back
//   pnpm demo:clear --everything     also when they hold customers that aren't demo ones
//
// Companies, people, phone numbers, serial numbers, countries of origin and the prices on
// quote-only products are invented. Money is worked out by the same code the website uses.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { formatMoney, purchaseTotals, round2 } from "@/lib/purchases/money";
import { addDays, dhakaToday, formatDay } from "@/lib/quotations/dates";
import { quotationTotals } from "@/lib/quotations/totals";
import { creditTotals, freedBy, shareOut } from "@/lib/returns/credit";
import { fiscalYearOf, vatLines, vatNumber, vatTotals } from "@/lib/vat/forms";
import type { Prisma } from "../generated/prisma/client";
import type {
  ActivitySubject,
  DeliveryStatus,
  LeadSource,
  LeadStatus,
  MoneyMoveKind,
  OrderStatus,
  PurchaseStatus,
  QuotationStatus,
  StockReason,
} from "../generated/prisma/enums";
import { syncInvoices } from "../src/lib/admin/billing";
import { creditSource } from "../src/lib/admin/credit-source";
import { syncPurchases } from "../src/lib/admin/purchase-costs";
import { stockLevels } from "../src/lib/admin/stock-levels";
import { changeStock } from "../src/lib/admin/stock-serials";
import { prisma } from "../src/lib/prisma";
import {
  activityBody,
  albums,
  customers,
  fieldActivities,
  industries,
  industryIntro,
  legalBody,
  legalPages,
  type SupplierKey,
  slideProducts,
  suppliers,
} from "./demo-content";

/** What was in settings, counters and products before; docs/ isn't in git. */
const BEFORE = "docs/data/backup/before-demo.json";
const MARK = "Demo record.";

/** Every table this fills (all of them were empty), for the clean-up. */
const TABLES = [
  "activities",
  "reminders",
  "vat_forms",
  "refund_allocations",
  "refunds",
  "credit_note_items",
  "credit_notes",
  "stock_serials",
  "stock_adjustments",
  "money_moves",
  "expenses",
  "supplier_payment_allocations",
  "supplier_payments",
  "purchase_items",
  "purchases",
  "suppliers",
  "payment_allocations",
  "payments_received",
  "invoice_items",
  "invoices",
  "warranty_certificates",
  "repair_jobs",
  "delivery_items",
  "deliveries",
  "customer_pos",
  "quotation_items",
  "quotations",
  "order_items",
  "orders",
  "quote_request_items",
  "quote_requests",
  "customer_contacts",
  "customers",
  "hero_slide_products",
  "industries",
  "field_activities",
  "gallery_albums",
  "legal_pages",
];

function onlyLocal() {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://none").hostname;
  if (host !== "localhost" && host !== "127.0.0.1")
    throw new Error("DATABASE_URL isn't a database on this computer. Stopped.");
}

/* ------------------------------------------------------- dates and chance */

const TODAY = dhakaToday();
const NOW = Date.now();
/** The day `n` days ago. */
const ago = (n: number) => addDays(TODAY, -n);
const date = (day: string) => new Date(`${day}T00:00:00Z`);
const daysAgo = (day: string) =>
  Math.round((Date.parse(TODAY) - Date.parse(day)) / 86_400_000);
/** A time on that day in Bangladesh, never later than now. */
const at = (n: number, hour = 11, minute = 0) => {
  const hm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return new Date(
    Math.min(Date.parse(`${ago(n)}T${hm}:00+06:00`), NOW - 60_000),
  );
};
/** The same every run on the same day. */
let seed = 20261226;
const chance = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a: number, b: number) =>
  a + Math.floor(chance() * (b - a + 1));
const pick = <T>(list: readonly T[]) =>
  list[Math.floor(chance() * list.length)];

/** A time-ordered id like the ones Prisma makes, for a moment in the past. */
let count = 0;
const newId = (when: Date) => {
  const ms = when.getTime().toString(16).padStart(12, "0");
  const n = (++count % 4096).toString(16).padStart(3, "0");
  const r = randomBytes(8).toString("hex");
  return `${ms.slice(0, 8)}-${ms.slice(8)}-7${n}-a${r.slice(0, 3)}-${r.slice(3, 15)}`;
};
const token = () => randomBytes(24).toString("base64url");
const CODE = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const reference = (prefix: string, n: number) =>
  `${prefix}-${ago(n).slice(2).replaceAll("-", "")}-${Array.from({ length: 4 }, () => pick([...CODE])).join("")}`;
const taka = (n: number) => `${n.toLocaleString("en-US")} taka`;

/* --------------------------------------------------------- what's traded */

/** Quote-only products bought for one customer, with an invented selling price. */
const special: [slug: string, price: number][] = [
  ["amprobe-dm-5-power-quality-analyzer", 285_000],
  ["3-phase-tdr-mtdr300", 845_000],
  ["det14c-and-det24c-earth-resistance-clamp-testers", 168_000],
  ["fluke-1736-three-phase-energy-logger", 615_000],
  ["fluke-1577-insulation-multimeter", 98_000],
  ["fluke-1654b-multifunction-installation-tester", 245_000],
  ["amprobe-at-6010-advanced-wire-tracer-kit", 118_000],
  ["fluke-705-loop-calibrator", 96_500],
  ["amprobe-bat-200-battery-tester", 88_000],
  ["fluke-983-particle-counter", 478_000],
  ["bite3-battery-impedance-test-equipment", 760_000],
];
/** Stocked products followed by serial number. */
const followed = [
  "fluke-87v-industrial-digital-multimeter",
  "fluke-1503-insulation-resistance-meter",
  "fluke-381-remote-display-true-rms-clamp-meter-with-iflex",
  "fluke-289-true-rms-data-logging-multimeter",
  "fluke-789-processmeter",
  "fluke-1630-2-fc-earth-ground-clamp",
  "hioki-ir3455-high-voltage-insulation-tester",
  "fluke-ti401-pro-thermal-scanner-camera",
];
const cheap = [
  "fluke-101-digital-multimeter",
  "hioki-3280-10f-ac-clamp-meter",
  "sanwa-cd800a-digital-multimeter",
  "fluke-107-palm-sized-digital-multimeter",
  "fluke-302-plus-clamp-meter",
  "extech-445702-hygro-thermometer-clock",
  "fluke-62-max-infrared-thermometers",
  "fluke-15b-plus-digital-multimeter",
  "hioki-dt4252-digital-multimeter",
  "fluke-17b-plus-digital-multimeter",
];
const middle = [
  "fluke-323-true-rms-clamp-meter",
  "fluke-117-digital-multimeter",
  "fluke-941-light-meter",
  "fluke-945-sound-level-meter",
  "fluke-325-true-rms-clamp-meter",
  "extech-rht20-humidity-and-temperature-datalogger",
  "fluke-179-true-rms-digital-multimeter",
  "fluke-925-vane-anemometer",
  "fluke-971-temperature-humidity-meter",
  "fluke-1503-insulation-resistance-meter",
  "fluke-87v-industrial-digital-multimeter",
];
const dear = [
  "fluke-381-remote-display-true-rms-clamp-meter-with-iflex",
  "fluke-289-true-rms-data-logging-multimeter",
  "fluke-922-airflow-meter",
  "fluke-1621-geo-earth-ground-tester",
  "fluke-789-processmeter",
  "fluke-1630-2-fc-earth-ground-clamp",
  "hioki-ir3455-high-voltage-insulation-tester",
];

type Line = {
  slug?: string;
  name?: string;
  quantity: number;
  price?: number;
  unit?: string;
};
type Pay = { at: number; part?: number; mode?: string };
type Buy = {
  from: SupplierKey;
  order: number;
  received?: number;
  expected?: number;
  /** Paid parts of the bill. */
  pays?: Pay[];
  bill?: { at: number; due: number };
};
type Deal = {
  c: number;
  lines: Line[];
  source?: LeadSource;
  /** Days ago, for each step it reached. */
  lead?: number;
  leadStatus?: LeadStatus;
  service?: string;
  category?: string;
  message?: string;
  quote?: number;
  quoteStatus?: QuotationStatus;
  answered?: number;
  viewed?: boolean;
  /** The day the order was made; `po: false` when it came without a PO. */
  order?: number;
  po?: boolean;
  /** Ordered on the website. */
  web?: boolean;
  orderStatus?: OrderStatus;
  /** Share of the ordered units (default all). */
  deliver?: { at: number; status: DeliveryStatus; part?: number }[];
  buy?: Buy;
  invoice?: { at: number; status?: "DRAFT" | "SENT" | "VOID"; term?: number };
  pays?: Pay[];
  vat?: number;
  ait?: number;
  discount?: number;
  /** Tag to find it again for returns, reminders and VAT forms. */
  tag?: string;
};

/* --------------------------------------------------------------- the deals */

const sources: LeadSource[] = [
  "WEBSITE",
  "PHONE",
  "WHATSAPP",
  "EMAIL",
  "COLD_VISIT",
  "REFERRAL",
  "WEBSITE",
  "WALK_IN",
  "EXHIBITION",
];

const stockLines = (big: number): Line[] => {
  const used = new Set<string>();
  const one = (list: string[], most: number): Line => {
    let slug = pick(list);
    while (used.has(slug)) slug = pick(list);
    used.add(slug);
    return { slug, quantity: between(1, most) };
  };
  return [
    one(cheap, 6),
    one(middle, 3),
    ...(chance() < 0.5 ? [one(cheap, 5)] : []),
    ...(chance() < 0.45 ? [one(middle, 2)] : []),
    ...(chance() < big ? [one(dear, 2)] : []),
  ];
};

/** The older, finished business: about a deal a week, growing over the year. */
function pastDeals(first: number): Deal[] {
  const deals: Deal[] = [];
  let n = 0;
  for (let day = first - 14; day > 52; day -= between(6, 9)) {
    n++;
    const c = between(0, 17);
    const term = customers[c].term ?? 0;
    const late = pick([-4, -2, 0, 0, 3, 6, 12, 20]);
    const special_ = n % 4 === 0;
    const [slug, price] = pick(special);
    const order = day - between(4, 9);
    const out = special_ ? order - between(20, 27) : order - between(2, 5);
    const invoice = Math.max(27, out);
    const due = invoice - term - late;
    const vat = n % 3 === 0 ? 7.5 : 0;
    const advance = special_ || n % 7 === 0;
    deals.push({
      c,
      lines: [
        ...(special_
          ? [{ slug, price, quantity: price > 400_000 ? 1 : 2 }]
          : []),
        ...stockLines(0.25 + (first - day) / 1400),
      ],
      source: pick(sources),
      lead: day + between(1, 4),
      leadStatus: "WON",
      quote: day,
      quoteStatus: n % 5 < 3 ? "INVOICED" : "ACCEPTED",
      answered: order,
      order,
      po: n % 6 !== 5,
      orderStatus: "DELIVERED",
      deliver:
        n % 9 === 0
          ? [
              { at: out + 2, status: "DELIVERED", part: 0.5 },
              { at: out, status: "DELIVERED" },
            ]
          : [{ at: out, status: "DELIVERED" }],
      ...(special_
        ? {
            buy: {
              from: n % 8 === 0 ? "patiya" : "linden",
              order: order - 1,
              received: out + 1,
              expected: out + 2,
              bill: { at: out + 1, due: out - 29 },
              pays: [{ at: Math.max(3, out - 24) }],
            } satisfies Buy,
          }
        : {}),
      invoice: { at: invoice },
      pays: [
        ...(advance ? [{ at: order, part: 0.4 }] : []),
        ...(due > 1 ? [{ at: due }] : [{ at: 9 }]),
      ],
      vat,
      ait: vat && n % 2 ? 3 : 0,
      discount: pick([0, 0, 2, 3, 5]),
      tag: vat ? "vat" : undefined,
    });
    // Business that didn't happen
    if (n % 3 === 1)
      deals.push({
        c: between(0, 17),
        lines: stockLines(0.6),
        source: pick(sources),
        lead: day + 2,
        leadStatus: "LOST",
        quote: day,
        quoteStatus: "DECLINED",
        answered: day - between(5, 9),
      });
    if (n % 4 === 2)
      deals.push({
        c: between(0, 25),
        lines: [{ slug: pick(middle), quantity: 1 }],
        source: pick(sources),
        lead: day - 1,
        leadStatus: "LOST",
        message: "Only checking the price for next year's budget.",
      });
  }
  // Orders from the website, paid on delivery
  let w = 0;
  for (let day = first - 9; day > 34; day -= between(7, 12)) {
    w++;
    const cancelled = w % 9 === 0;
    deals.push({
      c: between(18, 25),
      web: true,
      lines: [
        { slug: pick(cheap), quantity: between(1, 2) },
        ...(chance() < 0.35 ? [{ slug: pick(middle), quantity: 1 }] : []),
      ],
      order: day,
      orderStatus: cancelled ? "CANCELLED" : "DELIVERED",
      ...(cancelled
        ? {}
        : {
            deliver: [{ at: day - 2, status: "DELIVERED" as const }],
            invoice: { at: day - 2 },
            pays: [{ at: day - 3, mode: chance() < 0.4 ? "bKash" : "Cash" }],
          }),
    });
  }
  return deals;
}

/** The last weeks by hand, so that every status has something in it. */
const recentDeals: Deal[] = [
  /* leads */
  {
    c: 11,
    lead: 0,
    leadStatus: "NEW",
    lines: [
      { slug: "fluke-1736-three-phase-energy-logger", quantity: 1 },
      { slug: "fluke-325-true-rms-clamp-meter", quantity: 2 },
    ],
    message: "Need a quotation for a load study next month. Please call first.",
  },
  {
    c: 19,
    lead: 0,
    leadStatus: "NEW",
    lines: [],
    service: "thermography",
    message: "Can you do a thermal survey of a 6-storey building in Mirpur?",
  },
  {
    c: 13,
    lead: 1,
    leadStatus: "NEW",
    lines: [],
    category: "hvac-clean-rooms",
    message: "Looking for temperature loggers for four cold rooms.",
  },
  {
    c: 21,
    lead: 3,
    leadStatus: "NEW",
    lines: [{ slug: "extech-br-9cam-5m", quantity: 1 }],
  },
  {
    c: 7,
    source: "PHONE",
    lead: 2,
    leadStatus: "CONTACTED",
    lines: [{ slug: "fluke-971-temperature-humidity-meter", quantity: 3 }],
    message: "Wants delivery before the audit on the 10th.",
  },
  {
    c: 9,
    source: "EMAIL",
    lead: 6,
    leadStatus: "CONTACTED",
    lines: [{ slug: "fluke-983-particle-counter", quantity: 1 }],
    tag: "lead-later",
  },
  {
    c: 16,
    source: "COLD_VISIT",
    lead: 9,
    leadStatus: "CONTACTED",
    lines: [],
    service: "instrument-fleet-amc",
    message:
      "Around 60 instruments across two yards. Interested in a yearly contract.",
  },
  {
    c: 4,
    source: "REFERRAL",
    lead: 1,
    leadStatus: "CONTACTED",
    lines: [{ slug: "3-phase-tdr-mtdr300", quantity: 1 }],
  },
  {
    c: 25,
    lead: 12,
    leadStatus: "SPAM",
    lines: [],
    message: "We offer cheap website promotion, reply for the price list.",
  },
  /* quotations */
  {
    c: 2,
    source: "PHONE",
    lead: 1,
    leadStatus: "CONTACTED",
    quote: 0,
    quoteStatus: "DRAFT",
    vat: 7.5,
    lines: [
      {
        slug: "bite3-battery-impedance-test-equipment",
        price: 760_000,
        quantity: 1,
      },
      {
        slug: "fluke-381-remote-display-true-rms-clamp-meter-with-iflex",
        quantity: 2,
      },
    ],
  },
  {
    c: 15,
    source: "WHATSAPP",
    lead: 3,
    leadStatus: "CONTACTED",
    quote: 2,
    quoteStatus: "DRAFT",
    lines: [
      { slug: "fluke-941-light-meter", quantity: 2 },
      { slug: "fluke-945-sound-level-meter", quantity: 2 },
    ],
  },
  {
    c: 3,
    source: "EMAIL",
    lead: 3,
    leadStatus: "QUOTED",
    quote: 1,
    quoteStatus: "SENT",
    viewed: true,
    lines: [
      { slug: "fluke-983-particle-counter", price: 478_000, quantity: 1 },
      { slug: "fluke-922-airflow-meter", quantity: 1 },
      { slug: "extech-rht20-humidity-and-temperature-datalogger", quantity: 6 },
    ],
  },
  {
    c: 6,
    source: "PHONE",
    lead: 7,
    leadStatus: "QUOTED",
    quote: 5,
    quoteStatus: "SENT",
    viewed: true,
    discount: 3,
    lines: [
      { slug: "fluke-789-processmeter", quantity: 2 },
      { slug: "fluke-705-loop-calibrator", price: 96_500, quantity: 1 },
    ],
  },
  {
    c: 14,
    lead: 10,
    leadStatus: "QUOTED",
    quote: 8,
    quoteStatus: "SENT",
    lines: [
      { slug: "fluke-568-contact-infrared-temp-gun", quantity: 2 },
      {
        slug: "fluke-54-ii-b-data-logging-thermometer-with-dual-input",
        quantity: 1,
      },
    ],
  },
  {
    c: 8,
    source: "COLD_VISIT",
    lead: 17,
    leadStatus: "QUOTED",
    quote: 14,
    quoteStatus: "SENT",
    tag: "quote-later",
    lines: [
      { slug: "fluke-1630-2-fc-earth-ground-clamp", quantity: 1 },
      { slug: "fluke-1621-geo-earth-ground-tester", quantity: 1 },
    ],
  },
  {
    c: 12,
    source: "REFERRAL",
    lead: 6,
    leadStatus: "WON",
    quote: 4,
    quoteStatus: "ACCEPTED",
    answered: 1,
    viewed: true,
    vat: 7.5,
    lines: [
      { slug: "hioki-ir3455-high-voltage-insulation-tester", quantity: 1 },
      { slug: "fluke-1503-insulation-resistance-meter", quantity: 2 },
    ],
  },
  {
    c: 10,
    source: "EMAIL",
    lead: 23,
    leadStatus: "LOST",
    quote: 20,
    quoteStatus: "DECLINED",
    answered: 15,
    lines: [{ slug: "fluke-17b-plus-digital-multimeter", quantity: 20 }],
  },
  /* orders in progress */
  {
    c: 4,
    source: "PHONE",
    lead: 12,
    leadStatus: "WON",
    quote: 9,
    quoteStatus: "ACCEPTED",
    answered: 2,
    order: 2,
    orderStatus: "CONFIRMED",
    pays: [{ at: 1, part: 0.5 }],
    buy: { from: "linden", order: 1, expected: -24 },
    vat: 7.5,
    lines: [
      {
        slug: "fluke-1736-three-phase-energy-logger",
        price: 615_000,
        quantity: 2,
      },
    ],
  },
  {
    c: 0,
    source: "WHATSAPP",
    lead: 8,
    leadStatus: "WON",
    quote: 7,
    quoteStatus: "ACCEPTED",
    answered: 3,
    order: 3,
    orderStatus: "CONFIRMED",
    deliver: [{ at: 0, status: "DRAFT" }],
    lines: [
      { slug: "fluke-87v-industrial-digital-multimeter", quantity: 2 },
      { slug: "fluke-323-true-rms-clamp-meter", quantity: 3 },
    ],
  },
  {
    c: 16,
    source: "COLD_VISIT",
    lead: 22,
    leadStatus: "WON",
    quote: 18,
    quoteStatus: "ACCEPTED",
    answered: 12,
    order: 12,
    orderStatus: "CONFIRMED",
    buy: {
      from: "patiya",
      order: 11,
      expected: -4,
      bill: { at: 6, due: -2 },
      pays: [{ at: 6, part: 0.3 }],
    },
    lines: [
      {
        slug: "amprobe-dm-5-power-quality-analyzer",
        price: 285_000,
        quantity: 1,
      },
      {
        slug: "amprobe-at-6010-advanced-wire-tracer-kit",
        price: 118_000,
        quantity: 1,
      },
    ],
  },
  {
    c: 1,
    source: "EMAIL",
    lead: 16,
    leadStatus: "WON",
    quote: 14,
    quoteStatus: "ACCEPTED",
    answered: 10,
    order: 10,
    orderStatus: "SHIPPED",
    deliver: [{ at: 4, status: "DELIVERED", part: 0.5 }],
    lines: [
      { slug: "fluke-117-digital-multimeter", quantity: 6 },
      { slug: "fluke-302-plus-clamp-meter", quantity: 10 },
    ],
  },
  {
    c: 17,
    source: "PHONE",
    lead: 9,
    leadStatus: "WON",
    quote: 8,
    quoteStatus: "ACCEPTED",
    answered: 6,
    order: 6,
    orderStatus: "SHIPPED",
    deliver: [{ at: 1, status: "DISPATCHED" }],
    lines: [
      { slug: "fluke-62-max-infrared-thermometers", quantity: 4 },
      { slug: "fluke-971-temperature-humidity-meter", quantity: 1 },
    ],
  },
  {
    c: 7,
    source: "WHATSAPP",
    lead: 11,
    leadStatus: "WON",
    quote: 9,
    quoteStatus: "ACCEPTED",
    answered: 7,
    order: 7,
    orderStatus: "DELIVERED",
    deliver: [{ at: 2, status: "DELIVERED" }],
    lines: [
      { slug: "fluke-52-ii-dual-probe-digital-thermometer", quantity: 2 },
      { slug: "extech-445702-hygro-thermometer-clock", quantity: 8 },
    ],
  },
  /* invoices */
  {
    c: 5,
    source: "WALK_IN",
    lead: 9,
    leadStatus: "WON",
    quote: 8,
    quoteStatus: "INVOICED",
    answered: 5,
    order: 5,
    orderStatus: "DELIVERED",
    deliver: [{ at: 1, status: "DELIVERED" }],
    invoice: { at: 0, status: "DRAFT" },
    lines: [{ slug: "fluke-355-true-rms-2000-a-clamp-meter", quantity: 1 }],
  },
  {
    c: 2,
    source: "PHONE",
    lead: 17,
    leadStatus: "WON",
    quote: 15,
    quoteStatus: "INVOICED",
    answered: 9,
    order: 9,
    orderStatus: "DELIVERED",
    deliver: [{ at: 3, status: "DELIVERED" }],
    invoice: { at: 3 },
    vat: 7.5,
    ait: 3,
    tag: "vat",
    lines: [
      {
        slug: "fluke-ti401-pro-thermal-scanner-camera",
        price: 1_640_000,
        quantity: 1,
      },
    ],
  },
  {
    c: 3,
    source: "EMAIL",
    lead: 22,
    leadStatus: "WON",
    quote: 20,
    quoteStatus: "INVOICED",
    answered: 15,
    order: 15,
    orderStatus: "DELIVERED",
    deliver: [{ at: 10, status: "DELIVERED" }],
    invoice: { at: 10 },
    vat: 7.5,
    tag: "vat",
    lines: [
      { slug: "fluke-922-airflow-meter", quantity: 1 },
      { slug: "fluke-925-vane-anemometer", quantity: 2 },
      { slug: "extech-rht20-humidity-and-temperature-datalogger", quantity: 4 },
    ],
  },
  {
    c: 15,
    source: "WEBSITE",
    lead: 23,
    leadStatus: "WON",
    quote: 21,
    quoteStatus: "INVOICED",
    answered: 17,
    order: 17,
    orderStatus: "DELIVERED",
    deliver: [{ at: 13, status: "DELIVERED" }],
    invoice: { at: 13 },
    lines: [
      { slug: "fluke-941-light-meter", quantity: 3 },
      { slug: "fluke-945-sound-level-meter", quantity: 2 },
    ],
  },
  {
    c: 12,
    source: "PHONE",
    lead: 32,
    leadStatus: "WON",
    quote: 29,
    quoteStatus: "INVOICED",
    answered: 24,
    order: 24,
    orderStatus: "DELIVERED",
    deliver: [{ at: 18, status: "DELIVERED" }],
    invoice: { at: 18 },
    pays: [{ at: 5, part: 0.4 }],
    lines: [
      { slug: "hioki-ir3455-high-voltage-insulation-tester", quantity: 1 },
      { slug: "fluke-1503-insulation-resistance-meter", quantity: 2 },
      { slug: "fluke-179-true-rms-digital-multimeter", quantity: 3 },
    ],
  },
  {
    c: 17,
    source: "WHATSAPP",
    lead: 32,
    leadStatus: "WON",
    quote: 31,
    quoteStatus: "INVOICED",
    answered: 26,
    order: 26,
    orderStatus: "DELIVERED",
    deliver: [{ at: 22, status: "DELIVERED" }],
    invoice: { at: 22 },
    tag: "invoice-later",
    lines: [
      { slug: "fluke-568-contact-infrared-temp-gun", quantity: 1 },
      { slug: "fluke-62-max-infrared-thermometers", quantity: 5 },
    ],
  },
  {
    c: 0,
    source: "PHONE",
    lead: 31,
    leadStatus: "WON",
    quote: 30,
    quoteStatus: "INVOICED",
    answered: 24,
    order: 24,
    orderStatus: "DELIVERED",
    deliver: [{ at: 20, status: "DELIVERED" }],
    invoice: { at: 20 },
    pays: [{ at: 6 }],
    vat: 7.5,
    tag: "vat",
    lines: [
      { slug: "fluke-289-true-rms-data-logging-multimeter", quantity: 2 },
      { slug: "fluke-325-true-rms-clamp-meter", quantity: 3 },
      { slug: "fluke-107-palm-sized-digital-multimeter", quantity: 8 },
    ],
  },
  {
    c: 11,
    source: "WALK_IN",
    lead: 11,
    leadStatus: "WON",
    quote: 10,
    quoteStatus: "INVOICED",
    answered: 9,
    order: 9,
    po: false,
    orderStatus: "DELIVERED",
    deliver: [{ at: 8, status: "DELIVERED" }],
    invoice: { at: 8 },
    pays: [{ at: 7, mode: "Cheque" }],
    lines: [
      { slug: "fluke-1621-geo-earth-ground-tester", quantity: 1 },
      { slug: "fluke-t6-1000-electrical-tester", quantity: 2 },
      { slug: "fluke-15b-plus-digital-multimeter", quantity: 4 },
    ],
  },
  {
    c: 6,
    source: "PHONE",
    lead: 44,
    leadStatus: "WON",
    quote: 42,
    quoteStatus: "INVOICED",
    answered: 35,
    order: 35,
    orderStatus: "DELIVERED",
    deliver: [{ at: 28, status: "DELIVERED" }],
    invoice: { at: 28, status: "VOID" },
    lines: [{ slug: "fluke-773-milliamp-process-clamp-meter", quantity: 1 }],
    tag: "voided",
  },
  {
    c: 16,
    source: "EMAIL",
    lead: 62,
    leadStatus: "WON",
    quote: 60,
    quoteStatus: "INVOICED",
    answered: 55,
    order: 55,
    orderStatus: "DELIVERED",
    deliver: [{ at: 50, status: "DELIVERED" }],
    invoice: { at: 50 },
    lines: [
      { slug: "fluke-789-processmeter", quantity: 1 },
      { slug: "fluke-87v-industrial-digital-multimeter", quantity: 2 },
    ],
  },
  {
    c: 14,
    source: "REFERRAL",
    lead: 88,
    leadStatus: "WON",
    quote: 86,
    quoteStatus: "INVOICED",
    answered: 80,
    order: 80,
    orderStatus: "DELIVERED",
    deliver: [{ at: 75, status: "DELIVERED" }],
    invoice: { at: 75 },
    pays: [{ at: 40, part: 0.5 }],
    lines: [
      {
        slug: "fluke-54-ii-b-data-logging-thermometer-with-dual-input",
        quantity: 2,
      },
      {
        slug: "fluke-566-thermal-gun-infrared-contact-thermometer",
        quantity: 2,
      },
    ],
  },
  {
    c: 10,
    source: "PHONE",
    lead: 138,
    leadStatus: "WON",
    quote: 136,
    quoteStatus: "INVOICED",
    answered: 130,
    order: 130,
    orderStatus: "DELIVERED",
    deliver: [{ at: 125, status: "DELIVERED" }],
    invoice: { at: 125 },
    lines: [
      { slug: "fluke-101-digital-multimeter", quantity: 12 },
      { slug: "fluke-117-digital-multimeter", quantity: 2 },
    ],
  },
  /* straight from a quotation to an invoice: a service, no goods */
  {
    c: 3,
    source: "PHONE",
    lead: 72,
    leadStatus: "WON",
    quote: 70,
    quoteStatus: "INVOICED",
    answered: 64,
    invoice: { at: 60 },
    pays: [{ at: 33 }],
    lines: [
      {
        name: "On-site calibration of digital multimeters",
        unit: "Job",
        price: 1_800,
        quantity: 24,
      },
      {
        name: "Travel and daily allowance",
        unit: "Job",
        price: 9_500,
        quantity: 1,
      },
    ],
  },
  /* one big sale half a year ago, with a return */
  {
    c: 2,
    source: "EXHIBITION",
    lead: 190,
    leadStatus: "WON",
    quote: 185,
    quoteStatus: "INVOICED",
    answered: 176,
    order: 176,
    orderStatus: "DELIVERED",
    deliver: [{ at: 170, status: "DELIVERED" }],
    invoice: { at: 170 },
    pays: [{ at: 176, part: 0.5 }, { at: 128 }],
    vat: 7.5,
    tag: "vat",
    lines: [
      {
        slug: "fluke-ti401-pro-thermal-scanner-camera",
        price: 1_620_000,
        quantity: 1,
      },
      { slug: "fluke-355-true-rms-2000-a-clamp-meter", quantity: 1 },
    ],
  },
  {
    c: 0,
    source: "PHONE",
    lead: 51,
    leadStatus: "WON",
    quote: 50,
    quoteStatus: "INVOICED",
    answered: 47,
    order: 47,
    orderStatus: "DELIVERED",
    deliver: [{ at: 44, status: "DELIVERED" }],
    invoice: { at: 44 },
    pays: [{ at: 30 }],
    vat: 7.5,
    tag: "return",
    lines: [
      { slug: "fluke-87v-industrial-digital-multimeter", quantity: 3 },
      { slug: "fluke-179-true-rms-digital-multimeter", quantity: 4 },
    ],
  },
  /* website orders */
  {
    c: 18,
    web: true,
    order: 0,
    orderStatus: "PENDING",
    lines: [{ slug: "fluke-101-digital-multimeter", quantity: 1 }],
  },
  {
    c: 24,
    web: true,
    order: 0,
    orderStatus: "PENDING",
    lines: [
      { slug: "fluke-302-plus-clamp-meter", quantity: 1 },
      { slug: "fluke-1ac-ii-voltalert-electrical-tester", quantity: 2 },
    ],
  },
  {
    c: 22,
    web: true,
    order: 1,
    orderStatus: "PENDING",
    lines: [{ slug: "fluke-117-digital-multimeter", quantity: 1 }],
    message: "Please call before you come, I am at work until 5.",
  },
  {
    c: 20,
    web: true,
    order: 2,
    orderStatus: "CONFIRMED",
    lines: [{ slug: "sanwa-cd800a-digital-multimeter", quantity: 5 }],
  },
  {
    c: 23,
    web: true,
    order: 3,
    orderStatus: "SHIPPED",
    deliver: [{ at: 1, status: "DISPATCHED" }],
    lines: [{ slug: "fluke-62-max-infrared-thermometers", quantity: 2 }],
  },
  ...[5, 9, 13, 19, 25].map(
    (day, i): Deal => ({
      c: [21, 25, 19, 18, 23][i],
      web: true,
      order: day,
      orderStatus: "DELIVERED",
      deliver: [{ at: day - 2, status: "DELIVERED" }],
      invoice: { at: day - 2 },
      pays: [{ at: day - 3, mode: i % 2 ? "bKash" : "Cash" }],
      lines: [
        { slug: cheap[i], quantity: 1 + (i % 2) },
        ...(i === 3
          ? [{ slug: "fluke-323-true-rms-clamp-meter", quantity: 1 }]
          : []),
      ],
    }),
  ),
  {
    c: 22,
    web: true,
    order: 9,
    orderStatus: "CANCELLED",
    lines: [{ slug: "fluke-107-palm-sized-digital-multimeter", quantity: 1 }],
  },
];

/* ------------------------------------------------------------- the seeding */

type Tx = Prisma.TransactionClient;
type Row<T> = T & { id: string };
/** Numbered once every document is known, in date order. */
type Numbered = { id: string; number: string; when: Date };

async function seedDemo() {
  onlyLocal();
  if (await prisma.customer.count())
    throw new Error(
      "There are customers already. Run `pnpm demo:clear` first.",
    );
  const [settings, staff, cash, counters, products, solutions, slides] =
    await Promise.all([
      prisma.siteSettings.findUniqueOrThrow({ where: { id: 1 } }),
      prisma.staff.findFirstOrThrow({
        where: { role: "ADMIN", isActive: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.moneyAccount.findFirst({ where: { kind: "CASH" } }),
      prisma.documentCounter.findMany(),
      prisma.product.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          slug: true,
          name: true,
          sku: true,
          model: true,
          price: true,
          features: true,
          includes: true,
          countryOfOrigin: true,
          brand: { select: { name: true } },
          category: { select: { slug: true } },
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1,
            select: { url: true },
          },
        },
      }),
      prisma.solution.findMany({ select: { slug: true, coverImage: true } }),
      prisma.heroSlide.findMany({ select: { id: true, title: true } }),
    ]);
  if (!cash) throw new Error("No cash account found.");
  const P = new Map(products.map((p) => [p.slug, p]));
  const product = (slug: string) => {
    const p = P.get(slug);
    if (!p) throw new Error(`Product not found: ${slug}`);
    return p;
  };
  const me = staff.id;

  // The books start on the first of this month last year
  const booksStart = `${Number(TODAY.slice(0, 4)) - 1}${TODAY.slice(4, 7)}-01`;
  const FIRST = daysAgo(booksStart);

  /* -------------------------------------------------------- customers */

  const phone = (n: number) => `+8801300${String(n).padStart(6, "0")}`;
  const mail = (name: string, i: number) =>
    `${name
      .toLowerCase()
      .replace(/^(dr|prof)\. /, "")
      .replace(/[^a-z]+/g, ".")}${i}@example.com`;
  const who = customers.map((c, i) => {
    const when = at(FIRST + 20 - i, 10, i);
    return {
      ...c,
      id: newId(when),
      when,
      phone: phone(i + 1),
      email: mail(c.name, i + 1),
      full: `${c.address}, ${c.area}, ${c.district}`,
      seen: when,
    };
  });

  /* ------------------------------------- everything, worked out in memory */

  const acts: {
    type: ActivitySubject;
    id: string;
    when: Date;
    action: string;
    detail: () => string;
    staffId: string | null;
  }[] = [];
  const act = (
    type: ActivitySubject,
    id: string,
    when: Date,
    action: string,
    detail: string | (() => string),
    byStaff = true,
  ) =>
    acts.push({
      type,
      id,
      when,
      action,
      detail: typeof detail === "string" ? () => detail : detail,
      staffId: byStaff ? me : null,
    });

  const leads: Prisma.QuoteRequestCreateManyInput[] = [];
  const leadItems: Prisma.QuoteRequestItemCreateManyInput[] = [];
  const quotes: (Numbered & {
    row: Omit<Prisma.QuotationCreateManyInput, "number">;
  })[] = [];
  const quoteItems: Prisma.QuotationItemCreateManyInput[] = [];
  const orders: Prisma.OrderCreateManyInput[] = [];
  const orderItems: Prisma.OrderItemCreateManyInput[] = [];
  const pos: Prisma.CustomerPoCreateManyInput[] = [];
  const challans: (Numbered & {
    row: Omit<Prisma.DeliveryCreateManyInput, "number">;
    day: number;
  })[] = [];
  type ChallanItem = Prisma.DeliveryItemCreateManyInput & { slug?: string };
  const challanItems: ChallanItem[] = [];
  const invoices: (Numbered & {
    row: Omit<Prisma.InvoiceCreateManyInput, "number">;
    tag?: string;
    day: number;
  })[] = [];
  const invoiceItems: Row<Prisma.InvoiceItemCreateManyInput>[] = [];
  const receipts: (Numbered & {
    row: Omit<Prisma.PaymentReceivedCreateManyInput, "number">;
  })[] = [];
  const allocations: Prisma.PaymentAllocationCreateManyInput[] = [];
  const tagged = new Map<
    string,
    { lead?: string; quote?: string; invoice?: string }
  >();

  type PurchaseLine = {
    slug: string;
    quantity: number;
    unitPrice: number;
    orderItemId?: string;
  };
  type PurchasePlan = {
    id: string;
    when: Date;
    number: string;
    from: SupplierKey;
    order: number;
    expected?: number;
    received?: number;
    status: PurchaseStatus;
    lines: PurchaseLine[];
    freight: number;
    bill?: { at: number; due: number };
    pays: Pay[];
    costs: [category: string, percent: number, payee: string][];
    company?: string;
  };
  const purchases: PurchasePlan[] = [];
  /** Units that left the shelf, to buy enough beforehand. */
  const needs: { slug: string; quantity: number; day: number }[] = [];

  const RATE: Record<string, number> = {
    BDT: 1,
    USD: 122.5,
    EUR: 142.8,
    JPY: 0.79,
  };
  /** Supplier price for something we sell at `price` taka. */
  const buyPrice = (price: number, from: SupplierKey) =>
    round2(
      (price * (suppliers[from].kind === "IMPORT" ? 0.6 : 0.72)) /
        RATE[suppliers[from].currency],
    );
  const importCosts: PurchasePlan["costs"] = [
    ["Customs duty & taxes", 7.5, "Customs House, Chattogram"],
    ["C&F agent", 1.2, "Demo C&F Agency"],
    ["Bank & LC charges", 0.6, "Demo Bank PLC"],
  ];

  const lineOf = (l: Line, i: number) => {
    const p = l.slug ? product(l.slug) : null;
    const quantity = l.quantity;
    const unitPrice = l.price ?? p?.price ?? 45_000;
    return {
      productId: p?.id ?? null,
      position: i,
      name: p?.name ?? l.name ?? "Item",
      imageUrl: p?.images[0]?.url ?? null,
      highlights: p?.features.slice(0, 5).join("\n") || null,
      inTheBox: p?.includes.join("\n") || null,
      model: p?.model ?? null,
      brand: p?.brand?.name ?? null,
      origin: p
        ? (p.countryOfOrigin ??
          ["USA", "China", "Japan", "Germany"][p.slug.length % 4])
        : null,
      details: null,
      unit: l.unit ?? "Pcs",
      quantity,
      unitPrice,
      lineTotal: quantity * unitPrice,
      taxable: Boolean(p),
    };
  };

  const zoneOf = (district: string) =>
    district === "Chattogram"
      ? "chattogram-city"
      : district === "Dhaka"
        ? "dhaka-city"
        : "rest-of-country";
  const feeOf = (district: string, subtotal: number) =>
    subtotal >= 50_000 ? 0 : ({ Chattogram: 80, Dhaka: 120 }[district] ?? 150);

  let poCount = 400;
  const oneDeal = (d: Deal) => {
    const c = who[d.c];
    const touch = (when: Date) => {
      if (when > c.seen) c.seen = when;
    };
    const party = {
      customerId: c.id,
      name: c.name,
      company: c.company,
      phone: c.phone,
      email: c.email,
    };
    const ids: { lead?: string; quote?: string; invoice?: string } = {};
    if (d.tag) tagged.set(d.tag, ids);
    const source = d.source ?? "WEBSITE";
    const lines = d.lines.map(lineOf);

    if (d.lead !== undefined) {
      const when = at(d.lead, between(9, 17), between(0, 59));
      const id = newId(when);
      ids.lead = id;
      const ref = reference("SQ", d.lead);
      touch(when);
      leads.push({
        id,
        reference: ref,
        kind: d.lines.length
          ? "PRODUCT"
          : d.service
            ? "SERVICE"
            : d.category
              ? "CATEGORY"
              : "GENERAL",
        status: d.leadStatus ?? "NEW",
        ...party,
        city: c.district,
        preferredContact: pick([
          "WHATSAPP",
          "WHATSAPP",
          "PHONE",
          "EMAIL",
        ] as const),
        service: d.service ?? null,
        categorySlug: d.category ?? null,
        message: d.message ?? null,
        needsCalibration: chance() < 0.25,
        source,
        sourcePath: source === "WEBSITE" ? "/quote" : null,
        createdById: source === "WEBSITE" ? null : me,
        assignedToId:
          d.leadStatus === "NEW" || d.leadStatus === "SPAM" ? null : me,
        createdAt: when,
      });
      lines.forEach((l, i) => {
        leadItems.push({
          id: newId(new Date(when.getTime() + i)),
          quoteRequestId: id,
          productId: l.productId,
          productName: l.name,
          quantity: l.quantity,
        });
      });
      if (source !== "WEBSITE") {
        act("LEAD", id, when, "created", "Logged by hand");
        act("CUSTOMER", c.id, when, "lead", `Lead ${ref}`);
      } else if (d.leadStatus !== "NEW")
        act(
          "LEAD",
          id,
          at(d.lead, 18),
          "status",
          d.leadStatus === "SPAM" ? "New → Spam" : "New → Contacted",
        );
      if (d.leadStatus === "LOST" && d.quote === undefined)
        act(
          "LEAD",
          id,
          at(Math.max(0, d.lead - 4), 15),
          "status",
          "Contacted → Lost",
        );
      if (d.leadStatus === "CONTACTED" && d.message)
        act(
          "LEAD",
          id,
          at(d.lead, 17, 30),
          "note",
          "Spoke on the phone, will send details.",
        );
    }

    const charges = {
      discount: 0,
      discountPercent: d.discount || null,
      deliveryFee: d.web
        ? feeOf(
            c.district,
            lines.reduce((n, l) => n + l.lineTotal, 0),
          )
        : 0,
      vatPercent: d.vat ?? 0,
      aitPercent: d.ait ?? 0,
      adjustment: 0,
    };
    // Rounded down to a whole ten, as staff do on the phone
    const raw = quotationTotals(lines, charges);
    if (!d.web && raw.total % 10) charges.adjustment = -(raw.total % 10);
    const t = quotationTotals(lines, charges);
    const money = {
      subtotal: t.subtotal,
      discount: t.discount,
      discountPercent: charges.discountPercent,
      deliveryFee: t.deliveryFee,
      adjustment: t.adjustment,
      adjustmentLabel: t.adjustment ? "Rounding" : null,
      vatPercent: charges.vatPercent,
      vatAmount: t.vatAmount,
      aitPercent: charges.aitPercent,
      aitAmount: t.aitAmount,
      total: t.total,
    };
    const subject = lines[0]
      ? `Supply of ${lines[0].name}${lines.length > 1 ? " and other instruments" : ""}`.slice(
          0,
          200,
        )
      : null;
    const contact = c.contacts?.[0]?.[0] ?? c.name;

    const quoteNo: Numbered = { id: "", number: "", when: new Date(0) };
    if (d.quote !== undefined) {
      const when = at(d.quote, between(11, 16), between(0, 59));
      const sentAt = new Date(
        Math.min(when.getTime() + 1_800_000, NOW - 30_000),
      );
      const id = newId(when);
      ids.quote = id;
      touch(when);
      const answered = d.answered === undefined ? null : at(d.answered, 13);
      const status = d.quoteStatus ?? "SENT";
      const won = status === "ACCEPTED" || status === "INVOICED";
      const q = Object.assign(quoteNo, {
        id,
        when,
        row: {
          id,
          status,
          ...party,
          quoteRequestId: ids.lead ?? null,
          address: c.full,
          attention: contact,
          subject,
          quoteDate: date(ago(d.quote)),
          ...money,
          validUntil: date(addDays(ago(d.quote), settings.quoteValidDays)),
          deliveryTime: d.buy
            ? "3–4 weeks from purchase order"
            : "Ready stock: 2–3 working days",
          warranty: "1 year manufacturer's warranty",
          paymentTerms: d.pays?.some((p) => p.part)
            ? "50% advance, balance on delivery"
            : "Within 30 days of delivery (against bill)",
          notes: settings.quoteNotes || null,
          terms: settings.quoteTerms || null,
          publicToken: token(),
          sentAt: status === "DRAFT" ? null : sentAt,
          viewedAt: d.viewed || won ? at(Math.max(0, d.quote - 1), 12) : null,
          acceptedAt: won ? answered : null,
          acceptNote:
            won && d.order === undefined && !d.invoice
              ? "Approved. Please arrange delivery at the test lab gate."
              : null,
          declinedAt: status === "DECLINED" ? answered : null,
          createdById: me,
          signedById: me,
          createdAt: when,
        },
      });
      quotes.push(q);
      lines.forEach((l, i) => {
        quoteItems.push({
          id: newId(new Date(when.getTime() + i)),
          quotationId: id,
          ...l,
        });
      });
      act("QUOTATION", id, when, "created", "Created");
      act(
        "CUSTOMER",
        c.id,
        when,
        "quotation",
        () => `Quotation ${q.number} prepared`,
      );
      if (ids.lead)
        act(
          "LEAD",
          ids.lead,
          when,
          "quotation",
          () => `Quotation ${q.number} prepared`,
        );
      if (status !== "DRAFT") {
        act("QUOTATION", id, sentAt, "email", `Emailed to ${c.email}`);
        act(
          "CUSTOMER",
          c.id,
          sentAt,
          "email",
          () => `Quotation ${q.number} emailed to ${c.email}`,
        );
        if (ids.lead)
          act("LEAD", ids.lead, sentAt, "status", "Contacted → Quoted");
      }
      if (answered && (won || status === "DECLINED")) {
        act(
          "QUOTATION",
          id,
          answered,
          won ? "status" : "declined",
          won ? "Marked as accepted" : "Customer declined",
        );
        if (ids.lead)
          act(
            "LEAD",
            ids.lead,
            answered,
            "status",
            won ? "Quoted → Won" : "Quoted → Lost",
          );
      }
    }

    /* the order */
    let orderId: string | null = null;
    let orderNumber = "";
    let poId: string | null = null;
    const orderLineIds: string[] = [];
    if (d.order !== undefined) {
      const when = at(d.order, d.web ? between(8, 21) : 14, between(0, 59));
      orderId = newId(when);
      orderNumber = reference("SO", d.order);
      touch(when);
      const status = d.orderStatus ?? "CONFIRMED";
      orders.push({
        id: orderId,
        number: orderNumber,
        status,
        ...party,
        address: c.address,
        area: c.area,
        district: c.district,
        deliveryZone: zoneOf(c.district),
        notes: d.web ? (d.message ?? null) : null,
        subtotal: t.subtotal,
        discount: t.discount,
        deliveryFee: t.deliveryFee,
        vatAmount: t.vatAmount,
        aitAmount: t.aitAmount,
        adjustment: t.adjustment,
        total: t.total,
        createdAt: when,
      });
      lines.forEach((l, i) => {
        const id = newId(new Date(when.getTime() + i));
        orderLineIds.push(id);
        orderItems.push({
          id,
          orderId: orderId as string,
          productId: l.productId,
          productName: l.name,
          sku:
            d.web && d.lines[i].slug
              ? product(d.lines[i].slug as string).sku
              : null,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        });
      });
      const id = orderId;
      const so = orderNumber;
      const confirmed = new Date(
        Math.min(when.getTime() + 5_400_000, NOW - 20_000),
      );
      if (d.web) {
        if (status === "CANCELLED")
          act("ORDER", id, confirmed, "status", "Pending → Cancelled");
        else if (status !== "PENDING")
          act("ORDER", id, confirmed, "status", "Pending → Confirmed");
        if (status === "CANCELLED")
          act(
            "ORDER",
            id,
            confirmed,
            "note",
            "Customer changed their mind on the phone.",
          );
      } else {
        const q = quotes[quotes.length - 1];
        q.row.orderId = id;
        let against = "";
        if (d.po !== false) {
          poId = newId(when);
          const number = `${(c.company ?? c.name).slice(0, 3).toUpperCase()}/PO/${ago(d.order).slice(2, 4)}-${++poCount}`;
          against = `, purchase order ${number}`;
          pos.push({
            id: poId,
            number,
            date: date(ago(d.order)),
            customerId: c.id,
            quotationId: q.id,
            receivedById: me,
            createdAt: when,
          });
        }
        act(
          "ORDER",
          id,
          when,
          "order",
          () => `Created from quotation ${q.number}${against}`,
        );
        act(
          "QUOTATION",
          q.id,
          when,
          "order",
          `Turned into order ${so}${against}`,
        );
        act(
          "CUSTOMER",
          c.id,
          when,
          "order",
          () => `Order ${so} from quotation ${q.number}${against}`,
        );
      }
      if (d.message && !d.web) act("ORDER", id, confirmed, "note", d.message);

      /* bought for this order */
      if (d.buy) {
        const { from } = d.buy;
        const own = d.lines.flatMap((l, i) =>
          l.slug && l.price && P.get(l.slug)?.price == null
            ? [
                {
                  slug: l.slug,
                  quantity: l.quantity,
                  unitPrice: buyPrice(l.price, from),
                  orderItemId: orderLineIds[i],
                },
              ]
            : [],
        );
        const bought = at(d.buy.order, 15);
        purchases.push({
          id: newId(bought),
          when: bought,
          number: "",
          from,
          order: d.buy.order,
          expected: d.buy.expected,
          received: d.buy.received,
          status: d.buy.received === undefined ? "ORDERED" : "RECEIVED",
          lines: own,
          freight: suppliers[from].kind === "IMPORT" ? 85 : 0,
          bill: d.buy.bill,
          pays: d.buy.pays ?? [],
          costs:
            suppliers[from].kind === "IMPORT" && d.buy.received !== undefined
              ? importCosts
              : [],
        });
        act(
          "ORDER",
          id,
          bought,
          "order",
          `Items ordered from ${suppliers[from].name}`,
        );
      }

      /* challans */
      const special_ = new Set(
        d.buy
          ? d.lines.flatMap((l) =>
              l.slug && l.price && P.get(l.slug)?.price == null ? [l.slug] : [],
            )
          : [],
      );
      const sent = lines.map(() => 0);
      for (const go of d.deliver ?? []) {
        const made = at(go.at, 10, between(0, 40));
        const dc = newId(made);
        const out = go.status === "DISPATCHED" || go.status === "DELIVERED";
        const n: Numbered = { id: dc, number: "", when: made };
        const method = d.web
          ? "Courier"
          : pick(["Own vehicle", "Transport agency", "Courier"]);
        const by = c.contacts?.[0]?.[0] ?? c.name;
        challans.push(
          Object.assign(n, {
            day: go.at,
            row: {
              id: dc,
              status: go.status,
              orderId: id,
              customerId: c.id,
              date: date(ago(go.at)),
              name: c.name,
              company: c.company,
              phone: c.phone,
              address: c.full,
              method,
              trackingRef:
                method === "Courier" ? `CN${between(100_000, 999_999)}` : null,
              accessories:
                chance() < 0.3 ? "Spare test lead set\n9V battery" : null,
              dispatchedAt: out ? new Date(made.getTime() + 600_000) : null,
              deliveredAt: go.status === "DELIVERED" ? at(go.at, 16) : null,
              receivedBy: go.status === "DELIVERED" ? by : null,
              createdById: me,
              createdAt: made,
            },
          }),
        );
        lines.forEach((l, i) => {
          const left = l.quantity - sent[i];
          const quantity = go.part ? Math.floor(l.quantity * go.part) : left;
          if (!quantity) return;
          sent[i] += quantity;
          const slug = d.lines[i].slug;
          const forDeal = slug ? special_.has(slug) : true;
          challanItems.push({
            id: newId(new Date(made.getTime() + i)),
            deliveryId: dc,
            orderItemId: orderLineIds[i],
            productId: l.productId,
            position: i,
            name: l.name,
            model: l.model,
            brand: l.brand,
            unit: l.unit,
            quantity,
            inTheBox: l.inTheBox,
            // Bought for the order: typed on the challan only
            serials: forDeal
              ? Array.from(
                  { length: quantity },
                  () => `SN${between(10_000_000, 99_999_999)}`,
                ).join("\n")
              : null,
            slug: forDeal ? undefined : slug,
          });
          if (slug && !forDeal) needs.push({ slug, quantity, day: go.at });
        });
        act("DELIVERY", dc, made, "created", `Challan for order ${so}`);
        act(
          "ORDER",
          id,
          made,
          "delivery",
          () =>
            `Delivery challan ${n.number} ${out ? "dispatched" : "prepared"}`,
        );
        act(
          "CUSTOMER",
          c.id,
          made,
          "delivery",
          () => `Delivery challan ${n.number} for order ${so}`,
        );
        if (go.status === "DELIVERED") {
          act(
            "DELIVERY",
            dc,
            at(go.at, 16),
            "status",
            `Delivered, received by ${by}`,
          );
          act(
            "ORDER",
            id,
            at(go.at, 16),
            "delivery",
            () => `Delivery challan ${n.number} delivered, received by ${by}`,
          );
        }
      }
    }

    /* the invoice */
    let invoice: (typeof invoices)[number] | null = null;
    if (d.invoice) {
      const { at: day, status = "SENT" } = d.invoice;
      const when = at(day, 16, between(5, 55));
      const id = newId(when);
      ids.invoice = id;
      touch(when);
      const term = d.web ? 0 : (c.term ?? 0);
      const fromQuote = d.quoteStatus === "INVOICED";
      const q = d.quote === undefined ? null : quotes[quotes.length - 1];
      const inv = Object.assign({ id, number: "", when } satisfies Numbered, {
        tag: d.tag,
        day,
        row: {
          id,
          status,
          ...party,
          quotationId: fromQuote ? (q?.id ?? null) : null,
          orderId,
          orderNumber: fromQuote ? null : orderNumber || null,
          address: c.full,
          attention: contact,
          subject,
          invoiceDate: date(ago(day)),
          paymentTermDays: term,
          dueDate: date(addDays(ago(day), term)),
          ...money,
          notes: settings.invoiceNotes || null,
          terms: settings.invoiceTerms || null,
          publicToken: token(),
          sentAt: status === "DRAFT" ? null : new Date(when.getTime() + 60_000),
          voidedAt: status === "VOID" ? at(day - 1, 12) : null,
          createdById: me,
          signedById: me,
          createdAt: when,
        },
      });
      invoice = inv;
      invoices.push(inv);
      lines.forEach((l, i) => {
        invoiceItems.push({
          id: newId(new Date(when.getTime() + i)),
          invoiceId: id,
          ...l,
        });
      });
      const from = () =>
        fromQuote
          ? ` from quotation ${q?.number}`
          : ` from order ${orderNumber}`;
      act("INVOICE", id, when, "created", () => `Created${from()}`);
      act(
        "CUSTOMER",
        c.id,
        when,
        "invoice",
        () => `Invoice ${inv.number} created${from()}`,
      );
      if (orderId)
        act(
          "ORDER",
          orderId,
          when,
          "invoice",
          () => `Invoice ${inv.number} created`,
        );
      if (fromQuote && q)
        act(
          "QUOTATION",
          q.id,
          when,
          "invoice",
          () => `Invoice ${inv.number} created`,
        );
      if (status !== "DRAFT")
        act(
          "INVOICE",
          id,
          new Date(when.getTime() + 60_000),
          "email",
          `Emailed to ${c.email}`,
        );
      if (status === "VOID")
        act("INVOICE", id, at(day - 1, 12), "status", "Voided");
    }

    /* what they paid */
    let paid = 0;
    for (const p of d.pays ?? []) {
      const amount = p.part
        ? Math.round((t.total * p.part) / 100) * 100
        : t.total - paid;
      if (amount <= 0) continue;
      paid += amount;
      const mode = p.mode ?? pick(["Cheque", "Bank transfer", "Bank transfer"]);
      const when = at(p.at, between(11, 17), between(0, 59));
      const id = newId(when);
      touch(when);
      const n = Object.assign({ id, number: "", when } satisfies Numbered, {
        row: {
          id,
          customerId: c.id,
          date: date(ago(p.at)),
          amount,
          bankCharges: mode === "bKash" ? Math.round(amount * 0.015) : 0,
          // Bigger companies keep back tax and pay it for us
          taxDeducted:
            !d.web && d.c < 4 && !p.part ? Math.round(amount * 0.03) : 0,
          mode,
          accountId:
            mode === "Cash" ? cash.id : mode === "bKash" ? bkash.id : bank.id,
          reference:
            mode === "Cheque"
              ? `CHQ ${between(1_000_000, 9_999_999)}`
              : mode === "Cash"
                ? null
                : `TXN${between(10_000_000, 99_999_999)}`,
          poId: p.part ? poId : null,
          notes: p.part ? "Advance against the purchase order" : null,
          recordedById: me,
          createdAt: when,
        },
      });
      receipts.push(n);
      act("PAYMENT", id, when, "created", "Recorded");
      act(
        "CUSTOMER",
        c.id,
        when,
        "payment",
        () => `Payment ${n.number} of ${taka(amount)} received (${mode})`,
      );
      if (invoice) {
        allocations.push({
          id: newId(when),
          paymentId: id,
          invoiceId: invoice.id,
          amount,
        });
        const invId = invoice.id;
        act(
          "INVOICE",
          invId,
          when > invoice.when ? when : invoice.when,
          "payment",
          () => `${taka(amount)} paid (${n.number}, ${mode})`,
        );
      }
    }
  };

  const bankAt = at(FIRST, 9);
  const bank = {
    id: newId(bankAt),
    name: "Demo Bank, current account",
    kind: "BANK" as const,
    details: "A/C 0000-DEMO-0001",
    position: 1,
    openingBalance: 3_800_000,
  };
  const bkash = {
    id: newId(bankAt),
    name: "bKash merchant (demo)",
    kind: "MOBILE" as const,
    details: "01300-000000",
    position: 2,
    openingBalance: 24_500,
  };

  for (const d of [...pastDeals(FIRST), ...recentDeals]) oneDeal(d);

  /* ------------------------------------------------- stock and purchases */

  // Taken out by hand, so it has to have been bought too
  const changes: [
    slug: string,
    reason: StockReason,
    quantity: number,
    day: number,
    note: string,
  ][] = [
    [
      "fluke-101-digital-multimeter",
      "DAMAGED",
      1,
      142,
      "Dropped while unloading",
    ],
    [
      "fluke-62-max-infrared-thermometers",
      "OWN_USE",
      1,
      96,
      "Demo unit for customer visits",
    ],
    [
      "hioki-dt4252-digital-multimeter",
      "LOST",
      1,
      31,
      "Not found at the stock count",
    ],
  ];
  for (const [slug, , quantity, day] of changes)
    needs.push({ slug, quantity, day });

  /** Stock arrived on these days: the opening count, then four rounds of buying. */
  const rounds = [FIRST, 292, 203, 108, 37];
  /** On the shelf now, on top of what was sold; not listed: 1 to 4. */
  const keep: Record<string, number> = {
    "fluke-117-digital-multimeter": 4,
    "sanwa-cd800a-digital-multimeter": 2,
    "fluke-302-plus-clamp-meter": 6,
    "fluke-87v-industrial-digital-multimeter": 4,
    "fluke-ti401-pro-thermal-scanner-camera": 1,
    "fluke-15b-plus-digital-multimeter": 9,
    "fluke-101-digital-multimeter": 14,
  };
  const stocked = [
    ...new Set([...needs.map((n) => n.slug), ...cheap, ...middle, ...dear]),
  ];
  const opening: { slug: string; quantity: number; unitCost: number }[] = [];
  const supplierOf = (slug: string): SupplierKey => {
    const brand = product(slug).brand?.name;
    return brand === "Fluke"
      ? "harbour"
      : brand === "Extech"
        ? "nawab"
        : "kita";
  };
  const roundLines = rounds.map(() => new Map<SupplierKey, PurchaseLine[]>());
  for (const slug of stocked) {
    const p = product(slug);
    const price = p.price ?? 0;
    rounds.forEach((from, r) => {
      const until = rounds[r + 1] ?? -1;
      let quantity = needs
        .filter((n) => n.slug === slug && n.day <= from && n.day > until)
        .reduce((n, x) => n + x.quantity, 0);
      if (r === rounds.length - 1)
        quantity += keep[slug] ?? (price > 100_000 ? 1 : between(1, 4));
      if (!quantity) return;
      if (r === 0) {
        opening.push({
          slug,
          quantity,
          unitCost: Math.round((price * 0.69) / 10) * 10,
        });
        return;
      }
      const from_ = supplierOf(slug);
      const list = roundLines[r].get(from_) ?? [];
      list.push({ slug, quantity, unitPrice: buyPrice(price, from_) });
      roundLines[r].set(from_, list);
    });
  }
  roundLines.forEach((bySupplier, r) => {
    for (const [from, lines] of bySupplier) {
      const s = suppliers[from];
      const abroad = s.kind === "IMPORT";
      const received = rounds[r];
      const order = received + (abroad ? 24 : 4);
      const when = at(order, 12, r);
      const last = r === rounds.length - 1;
      purchases.push({
        id: newId(when),
        when,
        number: "",
        from,
        order,
        expected: received + 1,
        received,
        status: "RECEIVED",
        lines,
        freight: from === "harbour" ? 320 : from === "kita" ? 18_000 : 0,
        bill: { at: received, due: received - (abroad ? 0 : s.term) },
        // Abroad is paid before shipping; the last local bill is still open
        pays: abroad
          ? [{ at: order - 3, part: 0.3 }, { at: received + 9 }]
          : last
            ? []
            : [{ at: received - s.term - 2 }],
        costs: abroad ? importCosts : [],
      });
    }
  });
  // Bills and orders with nothing to do with a customer yet
  const extra: [
    SupplierKey,
    number,
    PurchaseStatus,
    PurchaseLine[],
    Partial<PurchasePlan>,
  ][] = [
    [
      "patiya",
      29,
      "RECEIVED",
      [
        {
          slug: "amprobe-bat-200-battery-tester",
          quantity: 2,
          unitPrice: 63_000,
        },
        { slug: "extech-ph100-ph-meter", quantity: 6, unitPrice: 10_400 },
      ],
      {
        received: 26,
        bill: { at: 26, due: -2 },
        pays: [{ at: 12, part: 0.25 }],
      },
    ],
    [
      "harbour",
      0,
      "DRAFT",
      [
        {
          slug: "fluke-117-digital-multimeter",
          quantity: 10,
          unitPrice: 133.86,
        },
        { slug: "fluke-302-plus-clamp-meter", quantity: 12, unitPrice: 48.34 },
      ],
      { expected: -28 },
    ],
    [
      "kita",
      8,
      "ORDERED",
      [
        {
          slug: "sanwa-cd800a-digital-multimeter",
          quantity: 20,
          unitPrice: 4177,
        },
        {
          slug: "hioki-dt4252-digital-multimeter",
          quantity: 6,
          unitPrice: 11_772,
        },
      ],
      { expected: -16, freight: 9000, pays: [{ at: 7, part: 0.3 }] },
    ],
    [
      "nawab",
      66,
      "CANCELLED",
      [{ slug: "extech-ph100-ph-meter", quantity: 4, unitPrice: 10_900 }],
      {},
    ],
  ];
  for (const [from, order, status, lines, more] of extra) {
    const when = at(order, 13, 20);
    purchases.push({
      id: newId(when),
      when,
      number: "",
      from,
      order,
      status,
      lines,
      freight: 0,
      pays: [],
      costs: [],
      ...more,
    });
  }

  /* ------------------------------------------------ document numbers */

  const defaults: Record<string, string> = {
    purchase: "PO-",
    supplierPayment: "PV-",
    expense: "EXP-",
    creditNote: "CN-",
    supplierCredit: "SC-",
    refund: "RF-",
    supplierRefund: "SR-",
  };
  const counter = new Map(counters.map((c) => [c.key, { ...c }]));
  const nextNumber = (key: string) => {
    const c = counter.get(key) ?? {
      key,
      prefix: defaults[key] ?? "",
      next: 1,
      digits: key.startsWith("vat-") ? 4 : 7,
      updatedAt: new Date(),
    };
    counter.set(key, c);
    return `${c.prefix}${String(c.next++).padStart(c.digits, "0")}`;
  };
  const numberAll = (key: string, list: { number: string; when: Date }[]) => {
    for (const x of [...list].sort(
      (a, b) => a.when.getTime() - b.when.getTime(),
    ))
      x.number = nextNumber(key);
  };
  numberAll("quotation", quotes);
  numberAll("invoice", invoices);
  numberAll("payment", receipts);
  numberAll("delivery", challans);
  numberAll("purchase", purchases);
  for (const i of invoices)
    if (!i.row.orderNumber)
      i.row.orderNumber =
        quotes.find((q) => q.id === i.row.quotationId)?.number ?? null;

  /* -------------------------------------- suppliers, payments, expenses */

  const supplierRows = (Object.keys(suppliers) as SupplierKey[]).map(
    (key, i) => {
      const s = suppliers[key];
      const when = at(FIRST + 12 - i, 11);
      return {
        key,
        id: newId(when),
        name: s.name,
        kind: s.kind,
        country: s.country,
        currency: s.currency,
        contacts: [
          {
            name: s.contact[0],
            designation: s.contact[1],
            phone: "",
            email: `sales${i + 1}@example.com`,
          },
        ],
        email: `orders${i + 1}@example.com`,
        phone: s.kind === "LOCAL" ? phone(900 + i) : null,
        address: `${s.country} (demo address)`,
        paymentTermDays: s.term,
        remarks: MARK,
        isActive: key !== "oldtown",
        createdAt: when,
      };
    },
  );
  const supplierId = (key: SupplierKey) =>
    supplierRows.find((s) => s.key === key)?.id as string;

  const purchaseRows: Prisma.PurchaseCreateManyInput[] = [];
  const purchaseItems: Prisma.PurchaseItemCreateManyInput[] = [];
  const vouchers: (Numbered & {
    row: Omit<Prisma.SupplierPaymentCreateManyInput, "number">;
  })[] = [];
  const voucherParts: Prisma.SupplierPaymentAllocationCreateManyInput[] = [];
  const expenses: (Numbered & {
    row: Omit<Prisma.ExpenseCreateManyInput, "number">;
  })[] = [];
  const spend = (
    n: number,
    category: string,
    amount: number,
    account: { id: string },
    payee: string | null,
    link: { purchaseId?: string; orderId?: string } = {},
  ) => {
    if (n < 0) return;
    const when = at(n, 12, between(0, 59));
    const id = newId(when);
    expenses.push(
      Object.assign({ id, number: "", when } satisfies Numbered, {
        row: {
          id,
          date: date(ago(n)),
          category,
          amount: Math.round(amount),
          mode: account.id === cash.id ? "Cash" : "Bank transfer",
          accountId: account.id,
          payee,
          recordedById: me,
          createdAt: when,
          ...link,
        },
      }),
    );
    act("EXPENSE", id, when, "created", "Recorded");
    if (link.purchaseId)
      act(
        "PURCHASE",
        link.purchaseId,
        when,
        "payment",
        `Import cost added: ${category}, ${taka(Math.round(amount))}`,
      );
  };

  for (const p of purchases) {
    const s = suppliers[p.from];
    const t = purchaseTotals(p.lines, {
      discount: 0,
      freight: p.freight,
      vatPercent: 0,
      adjustment: 0,
    });
    const rate = RATE[s.currency];
    purchaseRows.push({
      id: p.id,
      number: p.number,
      status: p.status,
      supplierId: supplierId(p.from),
      attention: s.contact[0],
      reference: `Q-${between(1000, 9999)}`,
      orderDate: date(ago(p.order)),
      expectedDate: p.expected === undefined ? null : date(ago(p.expected)),
      receivedDate: p.received === undefined ? null : date(ago(p.received)),
      currency: s.currency,
      exchangeRate: rate,
      subtotal: t.subtotal,
      freight: p.freight,
      total: t.total,
      shipping: s.kind === "IMPORT" ? "By air, to Chattogram" : null,
      paymentTerms:
        s.kind === "IMPORT"
          ? "30% with order, balance before shipping"
          : `Net ${s.term}`,
      ...(p.bill
        ? {
            billNumber: `${s.name.slice(0, 2).toUpperCase()}-${between(10_000, 99_999)}`,
            billDate: date(ago(p.bill.at)),
            dueDate: date(ago(p.bill.due)),
          }
        : {}),
      createdById: me,
      signedById: me,
      createdAt: p.when,
    });
    p.lines.forEach((l, i) => {
      const x = product(l.slug);
      purchaseItems.push({
        id: newId(new Date(p.when.getTime() + i)),
        purchaseId: p.id,
        productId: x.id,
        orderItemId: l.orderItemId ?? null,
        position: i,
        name: x.name,
        model: x.model,
        brand: x.brand?.name ?? null,
        unit: "Pcs",
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        lineTotal: round2(l.quantity * l.unitPrice),
      });
    });
    const sid = supplierId(p.from);
    act("PURCHASE", p.id, p.when, "created", "Created");
    act(
      "SUPPLIER",
      sid,
      p.when,
      "order",
      `Purchase ${p.number} created, ${formatMoney(t.total, s.currency)}`,
    );
    if (p.status !== "DRAFT")
      act(
        "PURCHASE",
        p.id,
        new Date(p.when.getTime() + 300_000),
        "status",
        p.status === "CANCELLED" ? "Draft → Cancelled" : "Draft → Ordered",
      );
    if (p.received !== undefined)
      act(
        "PURCHASE",
        p.id,
        at(p.received, 11),
        "status",
        `Goods received on ${formatDay(ago(p.received))}`,
      );
    let paid = 0;
    for (const pay of p.pays) {
      const amount = pay.part
        ? round2(t.total * pay.part)
        : round2(t.total - paid);
      if (amount <= 0) continue;
      paid = round2(paid + amount);
      const when = at(pay.at, 13, between(0, 59));
      const id = newId(when);
      // The bank's rate on the day, a little off the purchase's
      const amountTaka = Math.round(
        amount *
          (s.currency === "BDT" ? 1 : rate * (1 + between(-4, 9) / 1000)),
      );
      const n = Object.assign({ id, number: "", when } satisfies Numbered, {
        row: {
          id,
          supplierId: sid,
          date: date(ago(pay.at)),
          currency: s.currency,
          amount,
          amountTaka,
          mode: s.kind === "IMPORT" ? "Bank transfer" : "Cheque",
          accountId: bank.id,
          reference: `TT${between(100_000, 999_999)}`,
          recordedById: me,
          createdAt: when,
        },
      });
      vouchers.push(n);
      voucherParts.push({
        id: newId(when),
        paymentId: id,
        purchaseId: p.id,
        amount,
        amountTaka,
      });
      act("SUPPLIER_PAYMENT", id, when, "created", "Recorded");
      act(
        "SUPPLIER",
        sid,
        when,
        "payment",
        () =>
          `Paid ${formatMoney(amount, s.currency)} (${n.number}, ${n.row.mode})`,
      );
      act(
        "PURCHASE",
        p.id,
        when,
        "payment",
        () => `${formatMoney(amount, s.currency)} paid (${n.number})`,
      );
    }
    if (p.received !== undefined)
      for (const [category, percent, payee] of p.costs)
        spend(
          p.received + 1,
          category,
          (t.total * rate * percent) / 100,
          bank,
          payee,
          { purchaseId: p.id },
        );
  }
  numberAll("supplierPayment", vouchers);

  // Sending goods out by courier or transport, against its order
  challans.forEach((c, i) => {
    if (i % 5 === 0 && c.row.status === "DELIVERED")
      spend(
        c.day,
        "Transport",
        between(6, 28) * 100,
        cash,
        "Transport agency",
        {
          orderId: c.row.orderId ?? undefined,
        },
      );
  });

  /* --------------------------------------------- the month's own costs */

  const monthDay = (back: number, dd: number) => {
    const [y, m] = TODAY.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 - back, dd));
    return daysAgo(d.toISOString().slice(0, 10));
  };
  const moves: Prisma.MoneyMoveCreateManyInput[] = [];
  const move = (
    n: number,
    kind: MoneyMoveKind,
    amount: number,
    more: Partial<Prisma.MoneyMoveCreateManyInput>,
  ) => {
    if (n < 0) return;
    const when = at(n, 14, between(0, 59));
    const id = newId(when);
    moves.push({
      id,
      kind,
      date: date(ago(n)),
      amount,
      recordedById: me,
      createdAt: when,
      ...more,
    });
    act("MONEY_MOVE", id, when, "created", `Recorded, ${taka(amount)}`);
  };
  for (let k = 12; k >= 0; k--) {
    const raise = k < 6 ? 1.08 : 1;
    spend(monthDay(k, 3), "Office rent", 35_000, bank, "Building owner");
    spend(monthDay(k, 5), "Salary", 142_000 * raise, bank, "Staff salaries");
    spend(
      monthDay(k, 8),
      "Phone & internet",
      between(28, 36) * 100,
      cash,
      "Internet provider",
    );
    spend(
      monthDay(k, 11),
      "Utilities",
      between(55, 98) * 100,
      cash,
      "Electricity office",
    );
    spend(monthDay(k, 15), "Travel & food", between(60, 160) * 100, cash, null);
    if (k % 2)
      spend(
        monthDay(k, 18),
        "Office supplies",
        between(12, 60) * 100,
        cash,
        "Stationery shop",
      );
    if (k % 3 === 1)
      spend(
        monthDay(k, 20),
        "Marketing",
        between(80, 260) * 100,
        bank,
        "Print and online ads",
      );
    if (k % 4 === 2)
      spend(
        monthDay(k, 22),
        "Repair & maintenance",
        between(30, 90) * 100,
        cash,
        null,
      );
    move(monthDay(k, 2), "TRANSFER", 20_000, {
      fromId: bank.id,
      toId: cash.id,
      notes: "Cash for the month",
    });
    if (k % 3 === 0)
      move(monthDay(k, 16), "TAX_PAID", between(28, 52) * 1000, {
        fromId: bank.id,
        party: "VAT, last quarter",
        reference: `TR-${between(1000, 9999)}`,
      });
    if (k > 0 && k < 10)
      move(monthDay(k, 10), "LOAN_OUT", 50_000, {
        fromId: bank.id,
        party: "Demo Bank term loan",
      });
  }
  move(FIRST - 26, "OWNER_IN", 1_500_000, { toId: bank.id, party: "Owner" });
  move(318, "LOAN_IN", 1_000_000, {
    toId: bank.id,
    party: "Demo Bank term loan",
  });
  move(210, "ASSET_BOUGHT", 86_000, {
    fromId: bank.id,
    party: "Laptop for quotations",
  });
  move(150, "OWNER_OUT", 120_000, { fromId: bank.id, party: "Owner" });
  move(178, "OTHER_IN", 8_450, { toId: bank.id, party: "Bank interest" });
  move(62, "ASSET_SOLD", 14_000, { toId: cash.id, party: "Old printer" });
  move(27, "ASSET_WORN", 9_000, { party: "Laptop for quotations" });
  move(17, "TRANSFER", 30_000, {
    fromId: bkash.id,
    toId: bank.id,
    charge: 450,
  });
  for (const [day, amount] of [
    [240, 120_000],
    [130, 150_000],
    [48, 180_000],
  ])
    move(day, "TRANSFER", amount, {
      fromId: cash.id,
      toId: bank.id,
      notes: "Cash paid into the bank",
    });
  numberAll("expense", expenses);

  /* ------------------------------------------------------ serial numbers */

  type Unit = { id: string; productId: string; serial: string; day: number } & {
    purchaseId?: string;
    addedById?: string;
    deliveryId?: string;
  };
  const units: Unit[] = [];
  let serialNo = 48_210_000;
  const makeUnits = (
    slug: string,
    quantity: number,
    day: number,
    from: Partial<Unit>,
  ) => {
    if (!followed.includes(slug)) return [];
    return Array.from({ length: quantity }, () => {
      serialNo += between(3, 41);
      const u = {
        id: newId(at(day, 11)),
        productId: product(slug).id,
        serial: String(serialNo),
        day,
        ...from,
      };
      units.push(u);
      return u.serial;
    });
  };
  const adjustments: Prisma.StockAdjustmentCreateManyInput[] = opening.map(
    (o) => {
      const when = at(FIRST, 9, 30);
      const id = newId(when);
      const serials = makeUnits(o.slug, o.quantity, FIRST, { addedById: id });
      return {
        id,
        productId: product(o.slug).id,
        reason: "COUNT",
        date: date(booksStart),
        quantity: o.quantity,
        unitCost: o.unitCost,
        serials: serials.join("\n") || null,
        notes: "Opening stock",
        staffId: me,
        createdAt: when,
      };
    },
  );
  for (const [slug, reason, quantity, day, notes] of changes)
    adjustments.push({
      id: newId(at(day, 17)),
      productId: product(slug).id,
      reason,
      date: date(ago(day)),
      quantity: -quantity,
      notes,
      staffId: me,
      createdAt: at(day, 17),
    });
  for (const p of purchases)
    if (p.received !== undefined)
      for (const l of p.lines)
        makeUnits(l.slug, l.quantity, p.received, { purchaseId: p.id });
  units.sort((a, b) => b.day - a.day);
  const dayOfChallan = new Map(challans.map((c) => [c.id, c.day]));
  const itemDay = (i: ChallanItem) => dayOfChallan.get(i.deliveryId) ?? 0;
  for (const item of [...challanItems].sort(
    (a, b) => itemDay(b) - itemDay(a),
  )) {
    if (!item.slug || !followed.includes(item.slug)) continue;
    const free = units
      .filter(
        (u) =>
          u.productId === item.productId &&
          !u.deliveryId &&
          u.day >= itemDay(item),
      )
      .slice(0, item.quantity);
    for (const u of free) u.deliveryId = item.deliveryId;
    item.serials = free.map((u) => u.serial).join("\n") || null;
  }

  /* ------------------------------------------------------------- saving */

  let creditForVat = { invoiceId: "", noteId: "", day: 0 };

  mkdirSync("docs/data/backup", { recursive: true });
  writeFileSync(
    BEFORE,
    JSON.stringify(
      {
        settings: {
          booksStart: settings.booksStart,
          salesTarget: settings.salesTarget,
          vatName: settings.vatName,
          vatBin: settings.vatBin,
          vatAddress: settings.vatAddress,
        },
        counters: counters.map(({ updatedAt: _u, ...c }) => c),
        cash: { id: cash.id, openingBalance: cash.openingBalance },
        accounts: [bank.id, bkash.id],
        products: await prisma.product.findMany({
          where: {
            OR: [
              { serialsSince: { not: null } },
              { reorderLevel: { not: null } },
            ],
          },
          select: { id: true, serialsSince: true, reorderLevel: true },
        }),
      },
      null,
      2,
    ),
  );

  await prisma.$transaction(
    async (tx) => {
      await tx.customer.createMany({
        data: who.map((c, i) => ({
          id: c.id,
          type: c.company ? ("BUSINESS" as const) : ("INDIVIDUAL" as const),
          phone: c.phone,
          name: c.name,
          designation: c.designation ?? null,
          company: c.company,
          email: c.email,
          city: c.district,
          address: c.full,
          paymentTermDays: c.term ?? 0,
          remarks:
            i % 4 === 0 ? `${MARK} Prefers deliveries before noon.` : MARK,
          lastSeenAt: c.seen,
          createdAt: c.when,
          ...({
            1: {
              followUpAt: date(ago(2)),
              followUpNote: "Ask about the second lot of clamp meters",
            },
            8: {
              followUpAt: date(TODAY),
              followUpNote: "Tender result expected this week",
            },
            13: {
              followUpAt: date(ago(-3)),
              followUpNote: "Call after their board meeting",
            },
          }[i] ?? {}),
        })),
      });
      await tx.customerContact.createMany({
        data: who.flatMap((c, i) =>
          (c.contacts ?? []).map(([name, designation, department], k) => ({
            customerId: c.id,
            salutation: k % 2 ? "Mr." : null,
            name,
            designation,
            department,
            phone: phone(100 + i * 4 + k),
            email: mail(name, 100 + i * 4 + k),
          })),
        ),
      });
      await tx.quoteRequest.createMany({ data: leads });
      await tx.quoteRequestItem.createMany({ data: leadItems });
      await tx.order.createMany({ data: orders });
      await tx.orderItem.createMany({ data: orderItems });
      await tx.quotation.createMany({
        data: quotes.map((q) => ({ ...q.row, number: q.number })),
      });
      await tx.quotationItem.createMany({ data: quoteItems });
      await tx.customerPo.createMany({ data: pos });
      await tx.moneyAccount.createMany({ data: [bank, bkash] });
      await tx.moneyAccount.update({
        where: { id: cash.id },
        data: { openingBalance: 65_000 },
      });
      await tx.supplier.createMany({
        data: supplierRows.map(({ key: _k, ...s }) => s),
      });
      await tx.purchase.createMany({ data: purchaseRows });
      await tx.purchaseItem.createMany({ data: purchaseItems });
      await tx.supplierPayment.createMany({
        data: vouchers.map((v) => ({ ...v.row, number: v.number })),
      });
      await tx.supplierPaymentAllocation.createMany({ data: voucherParts });
      await tx.expense.createMany({
        data: expenses.map((e) => ({ ...e.row, number: e.number })),
      });
      await tx.moneyMove.createMany({ data: moves });
      await tx.delivery.createMany({
        data: challans.map((c) => ({ ...c.row, number: c.number })),
      });
      await tx.deliveryItem.createMany({
        data: challanItems.map(({ slug: _s, ...i }) => i),
      });
      await tx.stockAdjustment.createMany({ data: adjustments });
      await tx.stockSerial.createMany({
        data: units.map(({ day: _d, ...u }) => u),
      });
      await tx.product.updateMany({
        where: { slug: { in: followed } },
        data: { serialsSince: date(booksStart) },
      });
      for (const [slug, level] of Object.entries({
        "fluke-117-digital-multimeter": 5,
        "sanwa-cd800a-digital-multimeter": 5,
        "fluke-302-plus-clamp-meter": 5,
        "fluke-15b-plus-digital-multimeter": 4,
        "fluke-101-digital-multimeter": 5,
        "fluke-87v-industrial-digital-multimeter": 2,
      }))
        await tx.product.update({
          where: { slug },
          data: { reorderLevel: level },
        });
      await tx.invoice.createMany({
        data: invoices.map((i) => ({ ...i.row, number: i.number })),
      });
      await tx.invoiceItem.createMany({ data: invoiceItems });
      await tx.paymentReceived.createMany({
        data: receipts.map((r) => ({ ...r.row, number: r.number })),
      });
      await tx.paymentAllocation.createMany({ data: allocations });
      await syncInvoices(
        invoices.map((i) => i.id),
        tx,
      );
      await syncPurchases(
        purchases.map((p) => p.id),
        tx,
      );

      const vat = {
        vatName: "SIRC Engineering (demo)",
        vatBin: "000000000-0000",
        vatAddress: "Demo address, Chattogram",
      };
      await tx.siteSettings.update({
        where: { id: 1 },
        data: { booksStart: date(booksStart), salesTarget: 4_000_000, ...vat },
      });

      await returnsAndRefunds(tx);
      await vatForms(tx, vat);
      await reminders(tx);
      await websiteContent(tx);

      for (const c of counter.values())
        await tx.documentCounter.upsert({
          where: { key: c.key },
          create: {
            key: c.key,
            prefix: c.prefix,
            next: c.next,
            digits: c.digits,
          },
          update: { next: c.next },
        });
      await tx.activity.createMany({
        data: acts.map((a) => ({
          id: newId(a.when),
          subjectType: a.type,
          subjectId: a.id,
          action: a.action,
          detail: a.detail(),
          staffId: a.staffId,
          createdAt: a.when,
        })),
      });
      // "Last changed" follows the day each record is about, not the moment of seeding
      for (const table of TABLES) {
        const cols = await tx.$queryRaw<{ n: bigint }[]>`
          SELECT count(*) AS n FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = ${table}
            AND column_name IN ('createdAt', 'updatedAt')`;
        if (Number(cols[0].n) === 2)
          await tx.$executeRawUnsafe(
            `UPDATE "${table}" SET "updatedAt" = "createdAt"`,
          );
      }
    },
    { maxWait: 10_000, timeout: 100_000 },
  );

  /* --------------------------------------------------- returns, refunds */

  async function credit(
    tx: Tx,
    kind: "CUSTOMER" | "SUPPLIER",
    id: string,
    day: number,
    reason: string,
    pickLines: (l: { quantity: number; amount: number; name: string }) => {
      quantity: number;
      amount: number;
      goods: "BACK" | "NONE";
    } | null,
  ) {
    const source = await creditSource(kind, id, tx);
    if (!source || "error" in source)
      throw new Error(`Can't credit: ${source?.error}`);
    const picks = source.lines.flatMap((line) => {
      const p = pickLines(line);
      return p ? [{ id: line.id, ...p, line }] : [];
    });
    if (!picks.length) throw new Error("Nothing to credit");
    const t = creditTotals(source, picks, 0);
    const when = at(day, 15);
    const noteId = newId(when);
    const customer = kind === "CUSTOMER";
    const number = nextNumber(customer ? "creditNote" : "supplierCredit");
    const serials = picks.map((p) =>
      p.goods === "BACK" && p.line.serials
        ? p.line.pick.slice(0, p.quantity).join("\n")
        : "",
    );
    await tx.creditNote.create({
      data: {
        id: noteId,
        number,
        kind,
        date: date(ago(day)),
        invoiceId: customer ? id : null,
        purchaseId: customer ? null : id,
        reason,
        currency: source.currency,
        net: t.net,
        vatAmount: t.vat,
        aitAmount: t.ait,
        total: t.total,
        createdById: me,
        createdAt: when,
        items: {
          create: picks.map((p, position) => ({
            position,
            invoiceItemId: customer ? p.id : null,
            purchaseItemId: customer ? null : p.id,
            productId: p.line.productId,
            name: p.line.name,
            unit: p.line.unit,
            quantity: p.quantity,
            amount: p.amount,
            goods: p.goods,
            serials: serials[position] || null,
          })),
        },
      },
    });
    for (const [i, p] of picks.entries())
      if (p.goods === "BACK" && p.line.productId)
        await changeStock(tx, {
          product: {
            id: p.line.productId,
            name: p.line.name,
            serials: p.line.serials,
          },
          reason: customer ? "RETURN" : "SUPPLIER_RETURN",
          date: date(ago(day)),
          units: p.quantity,
          unitCost: null,
          serials: serials[i],
          notes: `${number} against ${source.number}`,
          staffId: me,
          creditNoteId: noteId,
        });
    // What was paid above the new total becomes an advance again
    let over = freedBy({
      total: source.total,
      credited: t.total,
      paid: source.paid,
    });
    const freed = over;
    if (customer)
      for (const a of await tx.paymentAllocation.findMany({
        where: { invoiceId: id },
        orderBy: { payment: { date: "desc" } },
      })) {
        const off = Math.min(over, a.amount);
        if (off <= 0) break;
        over -= off;
        if (off === a.amount)
          await tx.paymentAllocation.delete({ where: { id: a.id } });
        else
          await tx.paymentAllocation.update({
            where: { id: a.id },
            data: { amount: a.amount - off },
          });
      }
    else
      for (const a of await tx.supplierPaymentAllocation.findMany({
        where: { purchaseId: id },
        orderBy: { payment: { date: "desc" } },
      })) {
        const was = Number(a.amount);
        const off = Math.min(over, was);
        if (off <= 0) break;
        over = round2(over - off);
        const left = round2(was - off);
        if (left <= 0)
          await tx.supplierPaymentAllocation.delete({ where: { id: a.id } });
        else
          await tx.supplierPaymentAllocation.update({
            where: { id: a.id },
            data: {
              amount: left,
              amountTaka: Math.round((a.amountTaka * left) / was),
            },
          });
      }
    await (customer ? syncInvoices([id], tx) : syncPurchases([id], tx));
    const worth = formatMoney(t.total, source.currency);
    act("CREDIT_NOTE", noteId, when, "created", "Recorded");
    act(
      customer ? "INVOICE" : "PURCHASE",
      id,
      when,
      "credit",
      `Credit note ${number} of ${worth}: ${reason}`,
    );
    act(
      customer ? "CUSTOMER" : "SUPPLIER",
      source.party.id,
      when,
      "credit",
      `Credit note ${number} of ${worth} against ${source.number}`,
    );
    return {
      id: noteId,
      freed,
      currency: source.currency,
      partyId: source.party.id,
    };
  }

  async function refund(
    tx: Tx,
    kind: "CUSTOMER" | "SUPPLIER",
    partyId: string,
    amount: number,
    rate: number,
    currency: string,
    day: number,
  ) {
    const customer = kind === "CUSTOMER";
    const when = at(day, 12, 30);
    const id = newId(when);
    const payments = customer
      ? await tx.paymentReceived.findMany({
          where: { customerId: partyId, date: { lte: date(ago(day)) } },
          include: { allocations: true },
          orderBy: { date: "asc" },
        })
      : await tx.supplierPayment.findMany({
          where: { supplierId: partyId, date: { lte: date(ago(day)) } },
          include: { allocations: true },
          orderBy: { date: "asc" },
        });
    let left = amount;
    const parts: {
      paymentId?: string;
      supplierPaymentId?: string;
      amount: number;
      amountTaka: number;
    }[] = [];
    for (const p of payments) {
      const total = Number(p.amount);
      const free = round2(
        total - p.allocations.reduce((n, a) => n + Number(a.amount), 0),
      );
      const part = round2(Math.min(free, left));
      if (part <= 0) continue;
      left = round2(left - part);
      const paidTaka = "amountTaka" in p ? p.amountTaka : total;
      parts.push({
        ...(customer ? { paymentId: p.id } : { supplierPaymentId: p.id }),
        amount: part,
        amountTaka: Math.round((paidTaka * part) / total),
      });
    }
    if (left > 0) throw new Error("Refund is more than the advance");
    const number = nextNumber(customer ? "refund" : "supplierRefund");
    await tx.refund.create({
      data: {
        id,
        number,
        kind,
        date: date(ago(day)),
        customerId: customer ? partyId : null,
        supplierId: customer ? null : partyId,
        currency,
        amount,
        amountTaka: Math.round(amount * rate),
        mode: "Bank transfer",
        accountId: bank.id,
        reference: `TXN${between(10_000_000, 99_999_999)}`,
        recordedById: me,
        createdAt: when,
        allocations: { create: parts },
      },
    });
    act("REFUND", id, when, "created", "Recorded");
    act(
      customer ? "CUSTOMER" : "SUPPLIER",
      partyId,
      when,
      "payment",
      `${customer ? "Refunded" : "Paid back"} ${formatMoney(amount, currency)} (${number}, Bank transfer)`,
    );
  }

  async function returnsAndRefunds(tx: Tx) {
    const paid = invoices.filter((i) => i.tag === "return")[0];
    // One faulty meter comes back after it was paid for: refunded in part
    const back = await credit(
      tx,
      "CUSTOMER",
      paid.id,
      21,
      "Goods damaged or faulty",
      (l) =>
        /87V/i.test(l.name)
          ? {
              quantity: 1,
              amount: Math.round(l.amount / l.quantity),
              goods: "BACK",
            }
          : null,
    );
    creditForVat = { invoiceId: paid.id, noteId: back.id, day: 21 };
    await refund(
      tx,
      "CUSTOMER",
      back.partyId,
      Math.floor(back.freed / 1000) * 1000,
      1,
      "BDT",
      14,
    );
    // A price put right on an older invoice
    const old = invoices.filter(
      (i) => i.day > 70 && i.day < 110 && !i.tag && i.row.orderId,
    )[0];
    await credit(
      tx,
      "CUSTOMER",
      old.id,
      old.day - 6,
      "Price corrected",
      (() => {
        let done = false;
        return (l) => {
          if (done) return null;
          done = true;
          return {
            quantity: 0,
            amount: Math.round((l.amount * 0.05) / 10) * 10,
            goods: "NONE" as const,
          };
        };
      })(),
    );
    // Two meters go back to the supplier, who pays for them
    const from = purchases.filter(
      (p) => p.from === "harbour" && p.received === rounds[4],
    )[0];
    const slug = "fluke-15b-plus-digital-multimeter";
    const sentBack = await credit(
      tx,
      "SUPPLIER",
      from.id,
      28,
      "Wrong item supplied",
      (l) =>
        l.name === product(slug).name
          ? {
              quantity: 2,
              amount: round2((l.amount / l.quantity) * 2),
              goods: "BACK",
            }
          : null,
    );
    await refund(
      tx,
      "SUPPLIER",
      sentBack.partyId,
      sentBack.freed,
      121.9,
      "USD",
      16,
    );
  }

  /* -------------------------------------------------------- VAT forms */

  async function vatForms(
    tx: Tx,
    seller: { vatName: string; vatBin: string; vatAddress: string },
  ) {
    const issue = async (
      kind: "INVOICE" | "CREDIT",
      sourceId: string,
      invoiceId: string,
      day: number,
      more: {
        againstId?: string;
        reason?: string;
        cancelled?: string;
        rate?: number;
      } = {},
    ) => {
      const inv = await tx.invoice.findUniqueOrThrow({
        where: { id: invoiceId },
        include: { items: { orderBy: { position: "asc" } } },
      });
      const nets = shareOut(
        inv.items.map((i) => i.lineTotal),
        inv.subtotal - inv.discount,
        "BDT",
      );
      const full = (i: {
        name: string;
        brand: string | null;
        model: string | null;
      }) => [i.name, i.brand, i.model].filter(Boolean).join(", ");
      const note =
        kind === "CREDIT"
          ? await tx.creditNote.findUniqueOrThrow({
              where: { id: sourceId },
              include: {
                items: {
                  orderBy: { position: "asc" },
                  include: { invoiceItem: true },
                },
              },
            })
          : null;
      const rate = more.rate ?? inv.vatPercent;
      const included = more.rate !== undefined;
      const lines = vatLines(
        note
          ? {
              lines: note.items.flatMap((i) =>
                i.invoiceItem
                  ? [
                      {
                        name: full(i.invoiceItem),
                        unit: i.unit,
                        quantity: i.quantity,
                        amount: Number(i.amount),
                        taxable: i.invoiceItem.taxable,
                      },
                    ]
                  : [],
              ),
              extra: 0,
              vatAmount: Number(note.vatAmount),
            }
          : {
              lines: inv.items.map((i, n) => ({
                name: full(i),
                unit: i.unit,
                quantity: i.quantity,
                amount: nets[n],
                taxable: i.taxable,
              })),
              extra: inv.deliveryFee,
              vatAmount: inv.vatAmount,
            },
        rate,
        included,
      );
      const t = vatTotals(lines);
      const fiscalYear = fiscalYearOf(ago(day));
      const key = `vat-${kind === "INVOICE" ? "6.3" : "6.7"}-${fiscalYear}`;
      const serial = Number(nextNumber(key));
      const issuedAt = at(day, 17, between(0, 50));
      const id = newId(issuedAt);
      await tx.vatForm.create({
        data: {
          id,
          kind,
          fiscalYear,
          serial,
          issuedAt,
          invoiceId: kind === "INVOICE" ? invoiceId : null,
          creditNoteId: kind === "CREDIT" ? sourceId : null,
          againstId: more.againstId ?? null,
          sellerName: seller.vatName,
          sellerBin: seller.vatBin,
          sellerAddress: seller.vatAddress,
          buyerName: inv.company ?? inv.name,
          buyerAddress: inv.address,
          destination: inv.address,
          vehicle: "Own vehicle",
          reason: more.reason ?? null,
          signerName: staff.name,
          signerDesignation: staff.designation,
          vatPercent: rate,
          included,
          lines,
          value: t.value,
          vatAmount: t.vat,
          createdById: me,
          createdAt: issuedAt,
          ...(more.cancelled
            ? { cancelledAt: at(day, 18), cancelReason: more.cancelled }
            : {}),
        },
      });
      if (kind === "INVOICE" && included && !more.cancelled)
        await tx.invoice.update({
          where: { id: invoiceId },
          data: { vatIncluded: t.vat },
        });
      act(
        kind === "INVOICE" ? "INVOICE" : "CREDIT_NOTE",
        sourceId,
        issuedAt,
        "vat",
        `Mushak ${kind === "INVOICE" ? "6.3" : "6.7"} number ${vatNumber({ serial, fiscalYear })} issued`,
      );
      return id;
    };
    const taxed = invoices
      .filter((i) => i.row.vatAmount && i.row.status === "SENT")
      .sort((a, b) => a.when.getTime() - b.when.getTime());
    // The newest one still has to be issued
    for (const [n, i] of taxed.slice(0, -1).entries()) {
      if (n === 4)
        await issue("INVOICE", i.id, i.id, i.day, {
          cancelled: "Wrong delivery address",
        });
      const form = await issue("INVOICE", i.id, i.id, i.day);
      if (i.id === creditForVat.invoiceId)
        await issue("CREDIT", creditForVat.noteId, i.id, creditForVat.day, {
          againstId: form,
          reason: "Goods damaged or faulty",
        });
    }
    const inside = invoices.filter((i) => i.day === 13 && !i.row.vatAmount)[0];
    if (inside) await issue("INVOICE", inside.id, inside.id, 12, { rate: 5 });
  }

  async function reminders(tx: Tx) {
    const later: Prisma.ReminderCreateManyInput[] = [];
    const add = (
      kind: "LEAD" | "QUOTATION" | "INVOICE" | "STOCK",
      id: string | undefined,
      days: number,
      note: string,
    ) => {
      if (id)
        later.push({
          kind,
          subjectId: id,
          remindAt: date(ago(-days)),
          note,
          staffId: me,
        });
    };
    add(
      "LEAD",
      tagged.get("lead-later")?.lead,
      2,
      "Waiting for their room sizes",
    );
    add(
      "QUOTATION",
      tagged.get("quote-later")?.quote,
      4,
      "Engineer is on leave until then",
    );
    add(
      "INVOICE",
      tagged.get("invoice-later")?.invoice,
      3,
      "Promised a cheque this week",
    );
    add(
      "STOCK",
      product("fluke-117-digital-multimeter").id,
      5,
      "Already on the next order",
    );
    await tx.reminder.createMany({ data: later });
  }

  /* --------------------------------------------------------- the website */

  async function websiteContent(tx: Tx) {
    const cover = (slug: string) =>
      solutions.find((s) => s.slug === slug)?.coverImage ?? null;
    const by = {
      createdById: me,
      updatedById: me,
      status: "PUBLISHED" as const,
    };
    await tx.industry.createMany({
      data: industries.map((i, sortOrder) => ({
        slug: i.slug,
        name: i.name,
        icon: i.icon,
        summary: i.summary,
        intro: industryIntro(i.name),
        needs: i.needs.map(([title, body]) => ({ title, body })),
        products: i.products,
        solutions: i.solutions,
        services: i.services,
        coverImage: cover(i.cover),
        sortOrder,
        ...by,
      })),
    });
    await tx.fieldActivity.createMany({
      data: fieldActivities.map((a, sortOrder) => ({
        slug: a.slug,
        title: a.title,
        kind: a.kind,
        summary: a.summary,
        body: activityBody(a.title),
        relatedHref: a.relatedHref,
        coverImage: cover(a.cover),
        sortOrder,
        ...by,
      })),
    });
    const photos = [
      cheap.concat(middle).slice(0, 8),
      dear.concat(special.map(([s]) => s)).slice(0, 8),
    ];
    await tx.galleryAlbum.createMany({
      data: albums.map((a, i) => ({
        ...a,
        photos: photos[i].flatMap((slug) => {
          const p = product(slug);
          return p.images[0]?.url.startsWith("https://")
            ? [{ url: p.images[0].url, caption: p.name }]
            : [];
        }),
        sortOrder: i,
        ...by,
      })),
    });
    await tx.legalPage.createMany({
      data: legalPages.map((l) => ({
        ...l,
        body: legalBody(l.title),
        updatedById: me,
      })),
    });
    const linked: Prisma.HeroSlideProductCreateManyInput[] = [];
    for (const s of slides) {
      const [, wanted] =
        slideProducts.find(([title]) => title.test(s.title)) ?? [];
      products
        .filter((p) => wanted?.includes(p.category.slug) && p.images.length)
        .slice(0, 4)
        .forEach((p, position) => {
          linked.push({ slideId: s.id, productId: p.id, position });
        });
    }
    await tx.heroSlideProduct.createMany({ data: linked });
  }

  await check();
}

/* ------------------------------------------------------------- the check */

/** Recounts everything from the rows, as the pages do. */
async function check() {
  const problems: string[] = [];
  const names = new Map(
    (await prisma.product.findMany({ select: { id: true, name: true } })).map(
      (p) => [p.id, p.name],
    ),
  );
  for (const [id, s] of await stockLevels())
    if (s.onHand < 0)
      problems.push(`Stock below zero: ${names.get(id)} ${s.onHand}`);
  for (const i of await prisma.invoice.findMany({
    include: { allocations: true, items: true },
  })) {
    const paid = i.allocations.reduce((n, a) => n + a.amount, 0);
    const lines = i.items.reduce((n, l) => n + l.lineTotal, 0);
    const total =
      i.subtotal -
      i.discount +
      i.deliveryFee +
      i.vatAmount +
      i.aitAmount +
      i.adjustment;
    if (
      paid !== i.amountPaid ||
      lines !== i.subtotal ||
      total !== i.total ||
      paid > i.total - i.credited
    )
      problems.push(`Invoice ${i.number} doesn't add up`);
  }
  for (const p of await prisma.purchase.findMany({
    include: { allocations: true },
  })) {
    const paid = round2(
      p.allocations.reduce((n, a) => n + Number(a.amount), 0),
    );
    if (
      paid !== Number(p.amountPaid) ||
      paid > round2(Number(p.total) - Number(p.credited))
    )
      problems.push(`Purchase ${p.number} doesn't add up`);
  }
  for (const i of await prisma.deliveryItem.findMany({
    where: { product: { serialsSince: { not: null } } },
    include: { delivery: { select: { number: true } } },
  }))
    if ((i.serials?.split("\n").length ?? 0) !== i.quantity)
      problems.push(`Challan ${i.delivery.number}: serial numbers missing`);

  // No account may have gone below zero on any day
  const accounts = await prisma.moneyAccount.findMany();
  const [ins, outs, costs, moves, refunds] = await Promise.all([
    prisma.paymentReceived.findMany(),
    prisma.supplierPayment.findMany(),
    prisma.expense.findMany(),
    prisma.moneyMove.findMany(),
    prisma.refund.findMany(),
  ]);
  for (const a of accounts) {
    const steps = [
      ...ins
        .filter((x) => x.accountId === a.id)
        .map(
          (x) => [x.date, x.amount - x.bankCharges - x.taxDeducted] as const,
        ),
      ...outs
        .filter((x) => x.accountId === a.id)
        .map((x) => [x.date, -x.amountTaka] as const),
      ...costs
        .filter((x) => x.accountId === a.id)
        .map((x) => [x.date, -x.amount] as const),
      ...moves
        .filter((x) => x.fromId === a.id)
        .map((x) => [x.date, -x.amount - x.charge] as const),
      ...moves
        .filter((x) => x.toId === a.id)
        .map((x) => [x.date, x.amount] as const),
      ...refunds
        .filter((x) => x.accountId === a.id)
        .map(
          (x) =>
            [
              x.date,
              x.kind === "CUSTOMER" ? -x.amountTaka : x.amountTaka,
            ] as const,
        ),
    ].sort((x, y) => x[0].getTime() - y[0].getTime());
    let now = a.openingBalance;
    let low = now;
    for (const [, n] of steps) {
      now += n;
      low = Math.min(low, now);
    }
    console.log(`  ${a.name}: ${taka(now)} now, lowest ${taka(low)}`);
    if (low < 0) problems.push(`${a.name} went below zero (${taka(low)})`);
  }
  for (const table of [...TABLES].reverse()) {
    const [{ n }] = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(*) AS n FROM "${table}"`,
    );
    console.log(`  ${table}: ${n}`);
    // Certificates and repair jobs are made by hand, so the demo starts without any
    if (
      !Number(n) &&
      table !== "warranty_certificates" &&
      table !== "repair_jobs"
    )
      problems.push(`${table} is empty`);
  }
  console.log(
    problems.length
      ? `\nPROBLEMS\n${problems.join("\n")}`
      : "\nEverything adds up.",
  );
}

/* ----------------------------------------------------------- taking it out */

async function clearDemo() {
  onlyLocal();
  const own = await prisma.customer.count({
    where: {
      OR: [{ remarks: null }, { NOT: { remarks: { startsWith: MARK } } }],
    },
  });
  if (own && !process.argv.includes("--everything"))
    throw new Error(
      `${own} customer${own === 1 ? " isn't" : "s aren't"} demo data. Nothing was removed. Add --everything to remove them too.`,
    );
  if (!existsSync(BEFORE))
    throw new Error(`${BEFORE} is missing. Nothing was removed.`);
  const before = JSON.parse(readFileSync(BEFORE, "utf8"));
  await prisma.$transaction(
    async (tx) => {
      // No CASCADE: it stops if anything outside this list depends on them
      await tx.$executeRawUnsafe(
        `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")}`,
      );
      await tx.moneyAccount.deleteMany({
        where: { id: { in: before.accounts } },
      });
      await tx.moneyAccount.updateMany({
        where: { id: before.cash.id },
        data: { openingBalance: before.cash.openingBalance },
      });
      await tx.siteSettings.update({ where: { id: 1 }, data: before.settings });
      await tx.product.updateMany({
        where: {
          OR: [
            { serialsSince: { not: null } },
            { reorderLevel: { not: null } },
          ],
        },
        data: { serialsSince: null, reorderLevel: null },
      });
      for (const { id, ...p } of before.products)
        await tx.product.updateMany({ where: { id }, data: p });
      await tx.documentCounter.deleteMany();
      await tx.documentCounter.createMany({ data: before.counters });
    },
    { timeout: 60_000 },
  );
  console.log("The demo data is gone, and settings are as they were.");
}

(process.argv.includes("--clear") ? clearDemo() : seedDemo())
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
