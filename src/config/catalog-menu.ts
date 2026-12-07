// src/config/catalog-menu.ts
import type { LucideIcon } from "lucide-react";
import {
  BatteryCharging,
  CloudLightning,
  Cog,
  FlaskConical,
  Gauge,
  GraduationCap,
  Mountain,
  Network,
  ScanSearch,
  SlidersHorizontal,
  Sun,
  Thermometer,
  UtilityPole,
  Wind,
  Zap,
} from "lucide-react";

export type MenuSubcategory = { name: string; slug: string; count?: number };
export type MenuCategory = {
  name: string;
  slug: string;
  icon: LucideIcon;
  count: number;
  subcategories: MenuSubcategory[];
  brands: string[];
};

export const categoryHref = (slug: string) => `/category/${slug}`;
export const subcategoryHref = (parent: string, slug: string) =>
  `/category/${parent}/${slug}`;

/**
 * Icons per category slug, and the names used by the curated Solutions / Industries
 * shortcuts. The Products mega menu, mobile menu and footer no longer use this list:
 * they read live categories from the database (lib/catalog/menu.ts), so categories
 * are managed in the back office. New categories without an icon here get a generic one.
 */
export const catalogMenu: MenuCategory[] = [
  {
    name: "Electrical",
    slug: "electrical",
    icon: Zap,
    count: 918,
    brands: ["Hioki", "Fluke", "Extech", "Kyoritsu", "Testo"],
    subcategories: [
      { name: "Clamp meters", slug: "clamp-meters", count: 202 },
      { name: "Digital multimeters", slug: "digital-multimeters", count: 160 },
      { name: "Electrical testers", slug: "electrical-testers", count: 49 },
      { name: "Probes & sensors", slug: "probes-sensors", count: 56 },
      { name: "Analog meters", slug: "analog-meters", count: 26 },
      { name: "Borescopes", slug: "borescopes", count: 20 },
      {
        name: "General purpose testers",
        slug: "general-purpose-testers",
        count: 16,
      },
      { name: "Impedance analyzers", slug: "impedance-analyzers", count: 10 },
      {
        name: "Phase rotation indicators",
        slug: "phase-rotation-indicators",
        count: 9,
      },
      { name: "Oscilloscopes", slug: "oscilloscopes", count: 5 },
      { name: "Installation testers", slug: "installation-testers", count: 5 },
      { name: "Other meters", slug: "other-meters", count: 333 },
    ],
  },
  {
    name: "Temperature Meters",
    slug: "temperature-meters",
    icon: Thermometer,
    count: 252,
    brands: ["FLIR", "Fluke", "UNI-T", "Testo", "Extech"],
    subcategories: [
      {
        name: "Thermal imaging cameras",
        slug: "thermal-imaging-cameras",
        count: 172,
      },
      {
        name: "Infrared thermometers",
        slug: "infrared-thermometers",
        count: 67,
      },
      { name: "Temperature probes", slug: "temperature-probes", count: 6 },
      { name: "Contact thermometers", slug: "contact-thermometers", count: 2 },
      { name: "Industrial imaging", slug: "industrial-imaging", count: 2 },
    ],
  },
  {
    name: "Calibration",
    slug: "calibration",
    icon: SlidersHorizontal,
    count: 265,
    brands: ["Fluke", "Hioki", "Extech"],
    subcategories: [
      {
        name: "Temperature calibrators",
        slug: "temperature-calibrators",
        count: 81,
      },
      { name: "pH meters", slug: "ph-meters", count: 53 },
      { name: "Pressure calibrators", slug: "pressure-calibrators", count: 35 },
      {
        name: "Electrical calibrators",
        slug: "electrical-calibrators",
        count: 24,
      },
      { name: "Process calibrators", slug: "process-calibrators", count: 18 },
      {
        name: "Calibration accessories",
        slug: "calibration-accessories",
        count: 14,
      },
      { name: "Data acquisition", slug: "data-acquisition", count: 13 },
      { name: "mA loop calibrators", slug: "ma-loop-calibrators", count: 10 },
      {
        name: "Multifunction calibrators",
        slug: "multifunction-calibrators",
        count: 7,
      },
      { name: "Flow calibrators", slug: "flow-calibrators", count: 5 },
    ],
  },
  {
    name: "HVAC/Clean Rooms",
    slug: "hvac-clean-rooms",
    icon: Wind,
    count: 254,
    brands: ["Extech", "Testo", "FLIR", "Amprobe", "Lutron"],
    subcategories: [
      {
        name: "Temperature & humidity meters",
        slug: "temperature-humidity-meters",
        count: 40,
      },
      { name: "Moisture meters", slug: "moisture-meters", count: 28 },
      { name: "Flue gas analysers", slug: "flue-gas-analysers", count: 24 },
      { name: "Sound level meters", slug: "sound-level-meters", count: 23 },
      { name: "Indoor air quality", slug: "indoor-air-quality", count: 20 },
      {
        name: "Airflow meters & micromanometers",
        slug: "airflow-meters",
        count: 20,
      },
      { name: "Anemometers", slug: "anemometers", count: 18 },
      { name: "Water quality meters", slug: "water-quality-meters", count: 14 },
      { name: "Lux meters", slug: "lux-meters", count: 13 },
      { name: "Tachometers", slug: "tachometers", count: 12 },
      {
        name: "Humidity data loggers",
        slug: "humidity-data-loggers",
        count: 10,
      },
      { name: "Gas detectors", slug: "gas-detectors", count: 6 },
    ],
  },
  {
    name: "Insulation, Resistance and Battery",
    slug: "insulation-resistance-battery",
    icon: BatteryCharging,
    count: 119,
    brands: ["Hioki", "Kyoritsu", "Sanwa", "UNI-T", "Amprobe"],
    subcategories: [
      {
        name: "Insulation resistance testers",
        slug: "insulation-resistance-testers",
        count: 68,
      },
      {
        name: "Earth ground resistance testers",
        slug: "earth-ground-resistance-testers",
        count: 32,
      },
      { name: "Megohm meters", slug: "megohm-meters", count: 15 },
      {
        name: "Earth ground clamp meters",
        slug: "earth-ground-clamp-meters",
        count: 4,
      },
    ],
  },
  {
    name: "Power & Energy",
    slug: "power-energy",
    icon: Gauge,
    count: 54,
    brands: ["Hioki", "Fluke", "Extech", "Megger"],
    subcategories: [
      {
        name: "Power & energy loggers",
        slug: "power-energy-loggers",
        count: 20,
      },
      {
        name: "Power quality analyzers",
        slug: "power-quality-analyzers",
        count: 18,
      },
      { name: "Power analyzers", slug: "power-analyzers", count: 9 },
      {
        name: "Power quality clamp meters",
        slug: "power-quality-clamp-meters",
        count: 3,
      },
      {
        name: "Phase verification systems",
        slug: "phase-verification-systems",
        count: 2,
      },
    ],
  },
  {
    name: "Fault Testing & Diagnostics",
    slug: "fault-testing-diagnostics",
    icon: ScanSearch,
    count: 61,
    brands: ["Megger", "Amprobe", "Hioki", "Fluke"],
    subcategories: [
      { name: "Cable fault location", slug: "cable-fault-location", count: 32 },
      { name: "Leak detection", slug: "leak-detection", count: 10 },
      {
        name: "Cable locators & route tracers",
        slug: "cable-locators",
        count: 8,
      },
      {
        name: "Cable testing & diagnostics",
        slug: "cable-testing-diagnostics",
        count: 5,
      },
      {
        name: "Partial discharge diagnostics",
        slug: "partial-discharge-diagnostics",
        count: 4,
      },
    ],
  },
  {
    name: "Mechanical & Maintenance",
    slug: "mechanical-maintenance",
    icon: Cog,
    count: 56,
    brands: ["Hioki", "Fluke", "Lutron", "Megger"],
    subcategories: [
      { name: "Battery analyzers", slug: "battery-analyzers", count: 30 },
      { name: "Vibration meters", slug: "vibration-meters", count: 13 },
      {
        name: "Insulation multimeters",
        slug: "insulation-multimeters",
        count: 5,
      },
      {
        name: "Battery impedance testers",
        slug: "battery-impedance-testers",
        count: 4,
      },
    ],
  },
  {
    name: "Networking",
    slug: "networking",
    icon: Network,
    count: 60,
    brands: ["Fluke", "FLIR", "Megger", "Extech"],
    subcategories: [
      { name: "Installation & test", slug: "installation-test", count: 28 },
      { name: "Telecom test", slug: "telecom-test", count: 7 },
      { name: "Servers, storage & clients", slug: "servers-storage", count: 7 },
      { name: "Datacom cabling", slug: "datacom-cabling", count: 5 },
      {
        name: "Time domain reflectometers",
        slug: "time-domain-reflectometers",
        count: 4,
      },
      {
        name: "Fault locators & tone generators",
        slug: "fault-locators-tone-generators",
        count: 3,
      },
    ],
  },
  {
    name: "Pharma, Health & Biomedical",
    slug: "pharma-health-biomedical",
    icon: FlaskConical,
    count: 40,
    brands: ["Fluke", "Testo"],
    subcategories: [
      {
        name: "Biomedical test equipment",
        slug: "biomedical-test-equipment",
        count: 34,
      },
      { name: "Cooking oil & pH", slug: "cooking-oil-ph", count: 3 },
      {
        name: "Radiation measurement",
        slug: "radiation-measurement",
        count: 3,
      },
    ],
  },
  {
    name: "Civil Equipment",
    slug: "civil-equipment",
    icon: Mountain,
    count: 43,
    brands: ["Pasi"],
    subcategories: [
      { name: "Geophysical survey", slug: "geophysical-survey", count: 16 },
      { name: "Civil accessories", slug: "civil-accessories", count: 14 },
      { name: "As-built drawing", slug: "as-built-drawing", count: 12 },
    ],
  },
  {
    name: "Transformer & Relay Testing",
    slug: "transformer-relay-testing",
    icon: UtilityPole,
    count: 6,
    brands: ["Megger"],
    subcategories: [
      { name: "Oil testers", slug: "oil-testers", count: 4 },
      {
        name: "Transformer insulation testing",
        slug: "transformer-insulation-testing",
        count: 1,
      },
      {
        name: "Current transformer testing",
        slug: "current-transformer-testing",
        count: 1,
      },
    ],
  },
  {
    name: "Lightning Protection Solution",
    slug: "lightning-protection",
    icon: CloudLightning,
    count: 13,
    brands: ["Indelec"],
    subcategories: [
      { name: "Lightning conductors", slug: "lightning-conductors", count: 10 },
      {
        name: "Surge protection devices",
        slug: "surge-protection-devices",
        count: 2,
      },
      {
        name: "Obstacle warning lights",
        slug: "obstacle-warning-lights",
        count: 1,
      },
    ],
  },
  {
    name: "Renewable Energy",
    slug: "renewable-energy",
    icon: Sun,
    count: 13,
    brands: ["ZENOVOLT"],
    subcategories: [
      { name: "Solar panels", slug: "solar-panels", count: 12 },
      { name: "Solar street lights", slug: "solar-street-lights", count: 1 },
    ],
  },
  {
    name: "Education, Research & Development",
    slug: "education-research",
    icon: GraduationCap,
    count: 3,
    brands: ["Megger"],
    subcategories: [
      { name: "Loop & RCD testing", slug: "loop-rcd-testing", count: 3 },
    ],
  },
];
