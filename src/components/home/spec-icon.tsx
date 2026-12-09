// src/components/home/spec-icon.tsx
// Icons for spec / highlight tiles. A tile can name its icon (chosen in the back office);
// otherwise one is picked from its label. A fixed set of 64, picked for test & measurement
// specs, so the home page only ships these. Order of RULES matters: specific rules first.
import {
  Activity,
  AudioWaveform,
  Award,
  BadgeCheck,
  Battery,
  BatteryCharging,
  Bluetooth,
  Building2,
  Cable,
  CalendarCheck,
  Camera,
  ChartLine,
  CircleGauge,
  CircuitBoard,
  Cloud,
  CloudLightning,
  Cpu,
  Crosshair,
  Database,
  Droplets,
  Eye,
  Factory,
  Flame,
  FlaskConical,
  Focus,
  Fuel,
  Gauge,
  HardHat,
  HeartPulse,
  Layers,
  Lightbulb,
  type LucideIcon,
  Magnet,
  Mic,
  Monitor,
  MoveHorizontal,
  Network,
  Omega,
  Package,
  Plug,
  Power,
  Printer,
  Radar,
  Radiation,
  RotateCw,
  Ruler,
  ScanLine,
  Settings,
  ShieldCheck,
  Smartphone,
  Snowflake,
  SolarPanel,
  Sun,
  Thermometer,
  Timer,
  Umbrella,
  Usb,
  Vibrate,
  Volume2,
  Waves,
  Weight,
  Wifi,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";

/** Groups in the back-office picker, in order. */
export const SPEC_ICON_GROUPS = [
  "Electrical",
  "Power & energy",
  "Climate",
  "Measurement",
  "Imaging & sound",
  "Data & connectivity",
  "Quality & service",
  "Applications",
] as const;

type Group = (typeof SPEC_ICON_GROUPS)[number];

/** Icons a highlight can use, by the id saved with it. Never rename an id: slides store it. */
export const SPEC_ICONS = {
  // Electrical
  voltage: { icon: Zap, name: "Voltage", group: "Electrical" },
  current: { icon: Activity, name: "Current / signal", group: "Electrical" },
  resistance: { icon: Omega, name: "Resistance", group: "Electrical" },
  frequency: { icon: Waves, name: "Frequency", group: "Electrical" },
  plug: { icon: Plug, name: "Mains power", group: "Electrical" },
  battery: { icon: Battery, name: "Battery", group: "Electrical" },
  cable: { icon: Cable, name: "Leads / cables", group: "Electrical" },
  lightning: {
    icon: CloudLightning,
    name: "Surge / lightning",
    group: "Electrical",
  },
  // Power & energy
  power: { icon: Power, name: "Power / energy", group: "Power & energy" },
  charging: {
    icon: BatteryCharging,
    name: "Charging",
    group: "Power & energy",
  },
  solar: { icon: SolarPanel, name: "Solar / PV", group: "Power & energy" },
  harmonics: {
    icon: AudioWaveform,
    name: "Harmonics / waveform",
    group: "Power & energy",
  },
  circuit: { icon: CircuitBoard, name: "Circuit", group: "Power & energy" },
  chip: { icon: Cpu, name: "General", group: "Power & energy" },
  magnet: { icon: Magnet, name: "Magnetic", group: "Power & energy" },
  factory: { icon: Factory, name: "Industrial", group: "Power & energy" },
  // Climate
  temperature: { icon: Thermometer, name: "Temperature", group: "Climate" },
  heat: { icon: Flame, name: "Heat", group: "Climate" },
  cold: { icon: Snowflake, name: "Cold", group: "Climate" },
  humidity: { icon: Droplets, name: "Humidity", group: "Climate" },
  air: { icon: Wind, name: "Air / gas", group: "Climate" },
  light: { icon: Sun, name: "Light", group: "Climate" },
  lamp: { icon: Lightbulb, name: "Lamp", group: "Climate" },
  radiation: { icon: Radiation, name: "Radiation / EMF", group: "Climate" },
  // Measurement
  gauge: { icon: Gauge, name: "Range / accuracy", group: "Measurement" },
  pressure: { icon: CircleGauge, name: "Pressure", group: "Measurement" },
  target: { icon: Crosshair, name: "Target", group: "Measurement" },
  size: { icon: Ruler, name: "Size", group: "Measurement" },
  distance: { icon: MoveHorizontal, name: "Distance", group: "Measurement" },
  weight: { icon: Weight, name: "Weight", group: "Measurement" },
  time: { icon: Timer, name: "Time / speed", group: "Measurement" },
  rpm: { icon: RotateCw, name: "Rotation / RPM", group: "Measurement" },
  // Imaging & sound
  display: { icon: Monitor, name: "Display", group: "Imaging & sound" },
  camera: { icon: Camera, name: "Camera", group: "Imaging & sound" },
  focus: { icon: Focus, name: "Focus", group: "Imaging & sound" },
  scan: { icon: ScanLine, name: "Scan / view", group: "Imaging & sound" },
  eye: { icon: Eye, name: "Visual", group: "Imaging & sound" },
  radar: { icon: Radar, name: "Detection", group: "Imaging & sound" },
  microphone: { icon: Mic, name: "Microphone", group: "Imaging & sound" },
  sound: { icon: Volume2, name: "Sound", group: "Imaging & sound" },
  // Data & connectivity
  memory: {
    icon: Database,
    name: "Memory / logging",
    group: "Data & connectivity",
  },
  graph: {
    icon: ChartLine,
    name: "Graphs / trends",
    group: "Data & connectivity",
  },
  wireless: { icon: Wifi, name: "Wireless", group: "Data & connectivity" },
  bluetooth: {
    icon: Bluetooth,
    name: "Bluetooth",
    group: "Data & connectivity",
  },
  usb: { icon: Usb, name: "USB", group: "Data & connectivity" },
  network: { icon: Network, name: "Network", group: "Data & connectivity" },
  app: { icon: Smartphone, name: "Phone app", group: "Data & connectivity" },
  cloud: { icon: Cloud, name: "Cloud", group: "Data & connectivity" },
  // Quality & service
  safety: {
    icon: ShieldCheck,
    name: "Safety / rating",
    group: "Quality & service",
  },
  certified: { icon: Award, name: "Certified", group: "Quality & service" },
  calibrated: {
    icon: BadgeCheck,
    name: "Calibrated",
    group: "Quality & service",
  },
  rugged: { icon: HardHat, name: "Rugged", group: "Quality & service" },
  waterproof: {
    icon: Umbrella,
    name: "Water / dust proof",
    group: "Quality & service",
  },
  warranty: {
    icon: CalendarCheck,
    name: "Warranty",
    group: "Quality & service",
  },
  kit: { icon: Package, name: "Kit / contents", group: "Quality & service" },
  service: { icon: Wrench, name: "Service", group: "Quality & service" },
  // Applications
  printer: { icon: Printer, name: "Printer", group: "Applications" },
  layers: { icon: Layers, name: "Modes / layers", group: "Applications" },
  settings: {
    icon: Settings,
    name: "Functions / settings",
    group: "Applications",
  },
  vibration: { icon: Vibrate, name: "Vibration", group: "Applications" },
  fuel: { icon: Fuel, name: "Fuel / combustion", group: "Applications" },
  lab: { icon: FlaskConical, name: "Lab / research", group: "Applications" },
  medical: { icon: HeartPulse, name: "Medical", group: "Applications" },
  building: {
    icon: Building2,
    name: "Building / civil",
    group: "Applications",
  },
} as const satisfies Record<
  string,
  { icon: LucideIcon; name: string; group: Group }
>;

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
  [/network|ethernet|\blan\b|poe/i, Network],
  [/radio|wi-?fi|wireless|bluetooth/i, Wifi],
  [/memory|logging|storage capacity/i, Database],
  [/humid|%rh/i, Droplets],
  [/pressure|vacuum|\bk?pa\b|\bbar\b|psi/i, CircleGauge],
  [/o₂|o2|co₂|co2|\bco\b|gas|draught|draft|flow|air/i, Wind],
  [/resist|Ω|ohm/i, Omega],
  [/surge|lightning|impulse/i, CloudLightning],
  [/harmonic|thd|waveform/i, AudioWaveform],
  [/solar|\bpv\b|irradian/i, SolarPanel],
  [/volt|\bk?v\b/i, Zap],
  [/current|amp|\bk?a\b/i, Activity],
  [/temp|°c|sensitiv/i, Thermometer],
  [/frequen|hz/i, Waves],
  [/vibrat/i, Vibrate],
  [/rpm|rotation|tacho/i, RotateCw],
  [/calibrat/i, BadgeCheck],
  [/warrant/i, CalendarCheck],
  [/ip\s?\d|water|dust/i, Umbrella],
  [/cat\b|safety|rating|protect|drop|rugged/i, ShieldCheck],
  [/batter/i, Battery],
  [/power|energy|watt|\bk?wh?\b/i, Power],
  [/size|dimension|length|depth/i, Ruler],
  [/weight|mass/i, Weight],
  [/time|response|speed|rate/i, Timer],
  [/range|accura|resolution|mode|test/i, Gauge],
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
