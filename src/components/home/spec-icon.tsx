// src/components/home/spec-icon.tsx
// Picks an icon for a spec tile from its label. Order matters: specific rules first.
import {
  Activity,
  Battery,
  Camera,
  Cpu,
  Database,
  Droplets,
  Focus,
  Gauge,
  type LucideIcon,
  Mic,
  Monitor,
  Omega,
  Ruler,
  ScanLine,
  ShieldCheck,
  Thermometer,
  Timer,
  Waves,
  Weight,
  Wifi,
  Wind,
  Zap,
} from "lucide-react";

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

export function SpecIcon({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const Icon = RULES.find(([re]) => re.test(label))?.[1] ?? Cpu;
  return <Icon className={className} aria-hidden />;
}
