// src/config/menus/solutions-menu.ts
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Building,
  Cable,
  ClipboardCheck,
  CloudLightning,
  Cpu,
  FlaskConical,
  HeartPulse,
  Radio,
  ScanLine,
  Zap,
} from "lucide-react";
import {
  fallbackFeatures,
  liveStory,
  type MenuFeature,
} from "@/config/menu-features";
import { anchorsOn, productChips, productHighlight } from "./helpers";
import type { MegaMenuConfig } from "./types";

/**
 * Source: uniqueprime.com.bd/solutions (docs/data/json/solutions.json).
 * Their 75-item "Testing, Inspection & Auditing" group is split into four clearer groups.
 * Left out on purpose (outside the instrument business): Drone, Firefighting,
 * Communication Interception, Public Safety, Protective Equipment, Surveillance,
 * Search & Rescue. Add a group below to bring one back.
 */
type SolutionInput = {
  slug: string;
  name: string;
  icon: LucideIcon;
  items: string[];
  /** Product-category slugs from catalog-menu.ts, shown as chips. */
  products: string[];
  highlight: MenuFeature;
  story: MenuFeature;
};

const solutions: SolutionInput[] = [
  {
    slug: "electrical-testing",
    name: "Electrical testing & commissioning",
    icon: Zap,
    items: [
      "Substation testing & commissioning",
      "LV, MV & HV switchgear testing",
      "Relay testing",
      "Circuit breaker testing",
      "Insulation testing",
      "Hipot testing",
      "Battery testing",
      "Energy meter testing",
      "Power quality analysis",
      "Photovoltaic testing",
      "Annual inspection",
    ],
    products: [
      "insulation-resistance-battery",
      "power-energy",
      "transformer-relay-testing",
    ],
    highlight: productHighlight(
      "insulation-resistance-battery",
      "Insulation and earth testers we supply and calibrate",
    ),
    story: {
      kind: "Guide",
      title: "Fluke 1503 vs 1507: which insulation tester?",
      description: "Side-by-side for maintenance teams",
      href: "/blog/fluke-1503-vs-1507",
    },
  },
  {
    slug: "audits-assessments",
    name: "Audits & assessments",
    icon: ClipboardCheck,
    items: [
      "Energy audit",
      "Fire safety audit",
      "Lightning risk assessment",
      "Standard compliance audit",
      "Flue gas analysis",
    ],
    products: ["power-energy", "hvac-clean-rooms", "lightning-protection"],
    highlight: productHighlight(
      "power-energy",
      "Power quality analysers and energy loggers",
    ),
    story: {
      kind: "Guide",
      title: "Power quality monitoring with the KEW 6315",
      description: "Setting up a logger that tells you something",
      href: "/blog/kew-6315-power-quality-analyzer",
    },
  },
  {
    slug: "cable-testing",
    name: "Cable testing & diagnostics",
    icon: Cable,
    items: [
      "TDR cable fault pre-location",
      "Cable route tracing",
      "Cable fault pinpointing",
      "Cable identification",
      "VLF testing",
      "AC/DC withstand testing",
      "Partial discharge testing",
      "Tan delta testing",
    ],
    products: ["fault-testing-diagnostics", "insulation-resistance-battery"],
    highlight: productHighlight(
      "fault-testing-diagnostics",
      "Cable fault locators and route tracers",
    ),
    story: {
      kind: "Guide",
      title: "Underground cable faults: find them faster",
      description: "Pre-locate first, then pinpoint",
      href: "/blog/cable-fault-location",
    },
  },
  {
    slug: "condition-monitoring",
    name: "Condition monitoring",
    icon: Activity,
    items: [
      "Vibration monitoring",
      "Temperature & humidity monitoring",
      "Power quality monitoring",
      "Oil analysis",
      "Corrosion monitoring",
      "Compressed air system monitoring",
      "Steam trap monitoring",
      "Valve monitoring",
      "Gas monitoring",
      "Structural health monitoring",
      "Material degradation monitoring",
      "EMC monitoring",
    ],
    products: [
      "mechanical-maintenance",
      "temperature-meters",
      "hvac-clean-rooms",
    ],
    highlight: productHighlight(
      "mechanical-maintenance",
      "Vibration meters and battery analysers",
    ),
    story: {
      kind: "Guide",
      title: "Battery testing for UPS and substations",
      description: "Impedance trends beat single readings",
      href: "/blog/battery-testing",
    },
  },
  {
    slug: "civil-ndt",
    name: "Civil & structural NDT",
    icon: Building,
    items: [
      "Concrete NDT testing",
      "Concrete strength (SONREB)",
      "Rebar location & corrosion",
      "Crack assessment",
      "Pile inspection",
      "Load testing",
      "Bridge survey & inspection",
      "Road & pavement investigation",
      "Utility locating & mapping",
      "Underground pipeline inspection",
      "Geophysical investigation",
      "Excavation safety assessment",
    ],
    products: ["civil-equipment"],
    highlight: productHighlight(
      "civil-equipment",
      "Geophysical survey and as-built equipment",
    ),
    story: {
      kind: "Guide",
      title: "Geophysical survey: when do you need one?",
      description: "Before you dig, drill or build",
      href: "/blog/geophysical-survey",
    },
  },
  {
    slug: "metal-weld-coating",
    name: "Metal, weld & coating inspection",
    icon: ScanLine,
    items: [
      "Ultrasonic testing (DGS)",
      "Penetrant testing",
      "Railway track ultrasonic testing",
      "HTHA detection",
      "Pressure vessel weld inspection",
      "Weld defect analysis",
      "Hardness testing",
      "Heat-treated surface inspection",
      "Coating inspection",
      "Film thickness analysis",
      "Adhesion & pull-off testing",
      "Scrub & crocking tests",
    ],
    products: [],
    highlight: {
      kind: "Service",
      title: "Book an on-site inspection",
      description: "Our engineers come to your plant or site",
      href: "/request-quote?service=metal-weld-coating",
    },
    story: fallbackFeatures.story,
  },
  {
    slug: "analytical-labs",
    name: "Analytical labs",
    icon: FlaskConical,
    items: [
      "Water quality testing lab",
      "Food testing lab",
      "Oil & petrochemical testing lab",
      "Chemical testing lab",
      "Material testing lab",
      "Environmental testing lab",
      "Air quality testing lab",
      "Soil testing lab",
      "Clinical & medical equipment lab",
      "Lubricants testing lab",
      "Paint testing lab",
      "Waste water testing lab",
    ],
    products: ["pharma-health-biomedical", "hvac-clean-rooms", "calibration"],
    highlight: productHighlight(
      "calibration",
      "pH meters, calibrators and data acquisition",
    ),
    story: {
      kind: "Guide",
      title: "Indoor air quality: what to measure",
      description: "CO2, humidity, particles and airflow",
      href: "/blog/indoor-air-quality",
    },
  },
  {
    slug: "test-benches",
    name: "Automated test benches",
    icon: Cpu,
    items: [
      "Electrical test bench",
      "Pressure test bench",
      "Temperature test bench",
      "Flow meter test bench",
      "Energy meter test bench",
      "Circuit breaker test bench",
      "Cable test bench",
      "PRV & valve test bench",
      "Photovoltaic test bench",
      "Radio frequency test bench",
      "EMC test bench",
      "Custom bench to your specification",
    ],
    products: ["calibration", "electrical"],
    highlight: productHighlight(
      "calibration",
      "Reference calibrators for your bench",
    ),
    story: fallbackFeatures.story,
  },
  {
    slug: "network-analysis",
    name: "Communication & network analysis",
    icon: Radio,
    items: [
      "Network certification",
      "Optical & Ethernet certification",
      "Spectrum analysis",
      "Signal analysis",
      "Antenna analysis",
      "Network analysis",
    ],
    products: ["networking"],
    highlight: productHighlight(
      "networking",
      "Cable certifiers, fibre and telecom testers",
    ),
    story: {
      kind: "Guide",
      title: "Copper and fibre testing basics",
      description: "Verify, qualify or certify?",
      href: "/blog/network-testing-basics",
    },
  },
  {
    slug: "healthcare",
    name: "Healthcare & pharma",
    icon: HeartPulse,
    items: [
      "Biomedical solutions",
      "Medical device testing",
      "Process calibration",
      "HVAC validation",
      "Environmental monitoring",
      "Air quality monitoring",
      "Electrical preventive maintenance",
      "Mechanical preventive maintenance",
      "Thermal assessment",
      "Leak detection",
      "Energy auditing",
      "Pharmaceutical analysis",
    ],
    products: ["pharma-health-biomedical", "calibration", "hvac-clean-rooms"],
    highlight: productHighlight(
      "pharma-health-biomedical",
      "Biomedical test equipment and analysers",
    ),
    story: {
      kind: "Guide",
      title: "How to read a calibration certificate",
      description: "What an auditor checks first",
      href: "/blog/reading-a-calibration-certificate",
    },
  },
  {
    slug: "lightning-protection",
    name: "Lightning protection",
    icon: CloudLightning,
    items: [
      "Lightning protection design & consultancy",
      "ESE system inspection",
      "IoT lightning monitoring",
      "Lightning risk assessment",
    ],
    products: ["lightning-protection"],
    highlight: productHighlight(
      "lightning-protection",
      "ESE conductors and surge protection",
    ),
    story: {
      kind: "Guide",
      title: "Lightning protection in Bangladesh",
      description: "Why ESE systems are specified",
      href: "/blog/lightning-protection-bangladesh",
    },
  },
];

export const solutionsMenu: MegaMenuConfig = {
  groupsTitle: "Solutions",
  featuredTitle: "Featured",
  groups: solutions.map((s) => ({
    slug: s.slug,
    name: s.name,
    icon: s.icon,
    href: `/solutions/${s.slug}`,
    items: anchorsOn(`/solutions/${s.slug}`, s.items),
    chips:
      s.products.length > 0
        ? { title: "Instruments we use", links: productChips(s.products) }
        : undefined,
    featured: { highlight: s.highlight, story: liveStory(s.story) },
    footer: {
      title: "Request a service",
      description: "Tell us the job and we'll quote",
      href: `/request-quote?service=${s.slug}`,
    },
  })),
};
