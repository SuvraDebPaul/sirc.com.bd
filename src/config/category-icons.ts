// src/config/category-icons.ts
// The icons a category can be given in the back office (Category.icon stores the name).
// Every icon in the list comes along with this file: use it on the server and in the back
// office. The website's client components show an icon by name with <NamedIcon>, which reads
// public/images/category-icons.svg. After adding an icon here, run `pnpm icons:build`.
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Antenna,
  Atom,
  AudioWaveform,
  BatteryCharging,
  Bolt,
  Boxes,
  Building,
  Building2,
  Cable,
  CalendarClock,
  Camera,
  Car,
  CircuitBoard,
  ClipboardCheck,
  CloudLightning,
  CloudRain,
  Cog,
  Compass,
  Construction,
  Cpu,
  Crosshair,
  Droplets,
  Eye,
  Factory,
  Fan,
  FireExtinguisher,
  Flame,
  FlaskConical,
  Fuel,
  Gauge,
  GraduationCap,
  HardHat,
  HeartPulse,
  Layers,
  Leaf,
  Lightbulb,
  Magnet,
  Microscope,
  Monitor,
  Mountain,
  Network,
  Pipette,
  Plug,
  PlugZap,
  Radar,
  Radio,
  Router,
  Ruler,
  Satellite,
  Scale,
  ScanLine,
  ScanSearch,
  ShieldCheck,
  Shirt,
  Signal,
  SlidersHorizontal,
  Snowflake,
  Sprout,
  Stethoscope,
  Sun,
  TestTubes,
  Thermometer,
  Timer,
  TrainFront,
  Utensils,
  UtilityPole,
  Vibrate,
  Volume2,
  Waves,
  Weight,
  Wifi,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { catalogMenu } from "./catalog-menu";

/** Name (as stored in the database) -> icon. Order is the order shown in the picker. */
export const CATEGORY_ICONS = {
  Zap,
  PlugZap,
  Plug,
  Bolt,
  BatteryCharging,
  UtilityPole,
  CloudLightning,
  Sun,
  Thermometer,
  Flame,
  FireExtinguisher,
  Snowflake,
  Fan,
  Wind,
  CloudRain,
  Droplets,
  Waves,
  Gauge,
  Activity,
  AudioWaveform,
  Vibrate,
  Volume2,
  SlidersHorizontal,
  Timer,
  CalendarClock,
  Scale,
  Weight,
  Ruler,
  Compass,
  Crosshair,
  ScanSearch,
  ScanLine,
  Eye,
  Camera,
  Microscope,
  FlaskConical,
  TestTubes,
  Pipette,
  Atom,
  Magnet,
  Cog,
  Wrench,
  Cable,
  CircuitBoard,
  Cpu,
  Monitor,
  Network,
  Router,
  Wifi,
  Signal,
  Antenna,
  Radio,
  Radar,
  Satellite,
  Mountain,
  Leaf,
  Utensils,
  Sprout,
  Fuel,
  Factory,
  Building2,
  Building,
  Construction,
  HardHat,
  Car,
  TrainFront,
  ShieldCheck,
  ClipboardCheck,
  Stethoscope,
  HeartPulse,
  Lightbulb,
  GraduationCap,
  Layers,
  Shirt,
  Boxes,
} satisfies Record<string, LucideIcon>;

export type CategoryIconName = keyof typeof CATEGORY_ICONS;

export const categoryIconNames = Object.keys(
  CATEGORY_ICONS,
) as CategoryIconName[];

export const isCategoryIconName = (value: unknown): value is CategoryIconName =>
  typeof value === "string" && Object.hasOwn(CATEGORY_ICONS, value);

/** Icons the original categories shipped with, used until one is picked in the back office. */
const bySlug = new Map<string, LucideIcon>(
  catalogMenu.map((c) => [c.slug, c.icon]),
);

/** The picked icon, else the original one for that slug, else a generic box. */
export function categoryIcon(slug: string, name?: string | null): LucideIcon {
  if (isCategoryIconName(name)) return CATEGORY_ICONS[name];
  return bySlug.get(slug) ?? Boxes;
}

/** The registry name of a category's current icon (for pre-selecting the picker). */
export function categoryIconName(
  slug: string,
  name?: string | null,
): CategoryIconName | null {
  if (isCategoryIconName(name)) return name;
  const icon = bySlug.get(slug);
  if (!icon) return null;
  return categoryIconNames.find((n) => CATEGORY_ICONS[n] === icon) ?? null;
}

/** The icon with this registry name, else `fallback` (solutions, services, industries). */
export const iconByName = (
  name: string | null | undefined,
  fallback: LucideIcon,
): LucideIcon => (isCategoryIconName(name) ? CATEGORY_ICONS[name] : fallback);

/** A solution area's or core service's icon. */
export const solutionIcon = (name: string | null) => iconByName(name, Wrench);

/** An industry's icon. */
export const industryIcon = (name: string | null) => iconByName(name, Factory);
