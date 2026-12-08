// src/components/home/spec-icon.tsx
// Icons for spec / highlight tiles. A tile can name its icon (chosen in the back office);
// otherwise one is picked from its label. Order of RULES matters: specific rules first.
import {
  Activity,
  Award,
  Battery,
  Bluetooth,
  Camera,
  Cloud,
  Cpu,
  Crosshair,
  Database,
  Droplets,
  Eye,
  Flame,
  Focus,
  Gauge,
  Layers,
  Lightbulb,
  type LucideIcon,
  Magnet,
  Mic,
  Monitor,
  Omega,
  Package,
  Plug,
  Printer,
  Ruler,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sun,
  Thermometer,
  Timer,
  Usb,
  Volume2,
  Waves,
  Weight,
  Wifi,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";

/** Icons a highlight can use, by the id saved with it. */
export const SPEC_ICONS = {
  display: { icon: Monitor, name: "Display" },
  camera: { icon: Camera, name: "Camera" },
  microphone: { icon: Mic, name: "Microphone" },
  sound: { icon: Volume2, name: "Sound" },
  focus: { icon: Focus, name: "Focus" },
  scan: { icon: ScanLine, name: "Scan / view" },
  target: { icon: Crosshair, name: "Target" },
  eye: { icon: Eye, name: "Visual" },
  wireless: { icon: Wifi, name: "Wireless" },
  bluetooth: { icon: Bluetooth, name: "Bluetooth" },
  usb: { icon: Usb, name: "USB" },
  app: { icon: Smartphone, name: "Phone app" },
  cloud: { icon: Cloud, name: "Cloud" },
  memory: { icon: Database, name: "Memory" },
  printer: { icon: Printer, name: "Printer" },
  humidity: { icon: Droplets, name: "Humidity" },
  air: { icon: Wind, name: "Air / gas" },
  temperature: { icon: Thermometer, name: "Temperature" },
  heat: { icon: Flame, name: "Heat" },
  cold: { icon: Snowflake, name: "Cold" },
  light: { icon: Sun, name: "Light" },
  lamp: { icon: Lightbulb, name: "Lamp" },
  voltage: { icon: Zap, name: "Voltage" },
  current: { icon: Activity, name: "Current / signal" },
  resistance: { icon: Omega, name: "Resistance" },
  frequency: { icon: Waves, name: "Frequency" },
  magnet: { icon: Magnet, name: "Magnetic" },
  plug: { icon: Plug, name: "Mains power" },
  battery: { icon: Battery, name: "Battery" },
  safety: { icon: ShieldCheck, name: "Safety / rating" },
  certified: { icon: Award, name: "Certified" },
  gauge: { icon: Gauge, name: "Range / accuracy" },
  time: { icon: Timer, name: "Time / speed" },
  size: { icon: Ruler, name: "Size" },
  weight: { icon: Weight, name: "Weight" },
  layers: { icon: Layers, name: "Modes / layers" },
  kit: { icon: Package, name: "Kit / contents" },
  service: { icon: Wrench, name: "Service" },
  chip: { icon: Cpu, name: "General" },
} as const satisfies Record<string, { icon: LucideIcon; name: string }>;

export type SpecIconId = keyof typeof SPEC_ICONS;

export const SPEC_ICON_IDS = Object.keys(SPEC_ICONS) as [
  SpecIconId,
  ...SpecIconId[],
];

export const isSpecIconId = (v: unknown): v is SpecIconId =>
  typeof v === "string" && Object.hasOwn(SPEC_ICONS, v);

const RULES: [RegExp, LucideIcon][] = [
  [/display|screen/i, Monitor],
  [/camera|ir resolution|infrared res|detector/i, Camera],
  [/microphone/i, Mic],
  [/focus/i, Focus],
  [/field of view|fov|detection|distance/i, ScanLine],
  [/radio|wi-?fi|wireless|bluetooth/i, Wifi],
  [/memory|logging|storage capacity/i, Database],
  [/humid|%rh/i, Droplets],
  [/o₂|o2|co₂|co2|\bco\b|gas|draught|draft|flow|air/i, Wind],
  [/resist|Ω|ohm/i, Omega],
  [/volt|\bv\b/i, Zap],
  [/current|amp|\ba\b/i, Activity],
  [/temp|°c|sensitiv/i, Thermometer],
  [/frequen|hz/i, Waves],
  [/cat\b|safety|ip\s?\d|rating|protect|drop|rugged/i, ShieldCheck],
  [/batter|power/i, Battery],
  [/size|dimension|length|depth/i, Ruler],
  [/weight|mass/i, Weight],
  [/time|response|speed|rate/i, Timer],
  [/range|pressure|accura|resolution|mode|test/i, Gauge],
];

/** The icon picked from a label when none is chosen. */
export const autoSpecIcon = (label: string): LucideIcon =>
  RULES.find(([re]) => re.test(label))?.[1] ?? Cpu;

export function SpecIcon({
  label,
  icon,
  className,
}: {
  label: string;
  /** A chosen icon id; otherwise one is picked from the label. */
  icon?: string;
  className?: string;
}) {
  const Icon = isSpecIconId(icon) ? SPEC_ICONS[icon].icon : autoSpecIcon(label);
  return <Icon className={className} aria-hidden />;
}
