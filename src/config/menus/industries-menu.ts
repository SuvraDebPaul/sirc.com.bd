// src/config/menus/industries-menu.ts
import type { LucideIcon } from "lucide-react";
import {
  Factory,
  FireExtinguisher,
  Flame,
  GraduationCap,
  HardHat,
  HeartPulse,
  Microscope,
  Shirt,
  Sprout,
  TrainFront,
  Utensils,
  UtilityPole,
} from "lucide-react";
import {
  fallbackFeatures,
  liveStory,
  type MenuFeature,
} from "@/config/menu-features";
import { productLinks } from "./helpers";
import { solutionsMenu } from "./solutions-menu";
import type { MegaLink, MegaMenuConfig } from "./types";

/**
 * Industries from uniqueprime.com.bd (docs/data/json/industries.json), plus
 * Textile & RMG and the pharma content from the old sirc-engineering repo.
 * Left out on purpose: Defense & Law Enforcement (jamming, VVIP security),
 * Environment & Public Safety (surveillance) — outside the instrument business.
 *
 * Middle column = products for that industry; chips below = related solutions.
 */
type IndustryInput = {
  slug: string;
  name: string;
  icon: LucideIcon;
  /** "category/sub-category" (or just "category") slugs from catalog-menu.ts. */
  products: string[];
  /** Group slugs from solutions-menu.ts. */
  solutions: string[];
  highlight: MenuFeature;
  story: MenuFeature;
};

const solution = (
  slug: string,
  title: string,
  description: string,
): MenuFeature => ({
  kind: "Solution",
  title,
  description,
  href: `/solutions/${slug}`,
});

/** Solution chips by slug, with names taken from solutions-menu.ts (unknown slugs are skipped). */
const solutionLinks = (slugs: string[]): MegaLink[] =>
  slugs.flatMap((slug) => {
    const group = solutionsMenu.groups.find((g) => g.slug === slug);
    return group ? [{ label: group.name, href: group.href }] : [];
  });

const industries: IndustryInput[] = [
  {
    slug: "power-utilities",
    name: "Power & utilities",
    icon: UtilityPole,
    products: [
      "insulation-resistance-battery/insulation-resistance-testers",
      "insulation-resistance-battery/earth-ground-resistance-testers",
      "fault-testing-diagnostics/cable-fault-location",
      "fault-testing-diagnostics/cable-locators",
      "fault-testing-diagnostics/partial-discharge-diagnostics",
      "power-energy/power-quality-analyzers",
      "power-energy/power-energy-loggers",
      "transformer-relay-testing/oil-testers",
      "transformer-relay-testing/current-transformer-testing",
      "temperature-meters/thermal-imaging-cameras",
      "mechanical-maintenance/battery-analyzers",
      "electrical/clamp-meters",
    ],
    solutions: [
      "electrical-testing",
      "cable-testing",
      "condition-monitoring",
      "lightning-protection",
    ],
    highlight: solution(
      "electrical-testing",
      "Electrical testing & commissioning",
      "Substations, switchgear, relays and breakers",
    ),
    story: {
      kind: "Guide",
      title: "Power quality monitoring with the KEW 6315",
      description: "Setting up a logger that tells you something",
      href: "/blog/kew-6315-power-quality-analyzer",
    },
  },
  {
    slug: "textile-rmg",
    name: "Textile & RMG",
    icon: Shirt,
    products: [
      "temperature-meters/thermal-imaging-cameras",
      "temperature-meters/infrared-thermometers",
      "hvac-clean-rooms/temperature-humidity-meters",
      "hvac-clean-rooms/humidity-data-loggers",
      "hvac-clean-rooms/moisture-meters",
      "hvac-clean-rooms/sound-level-meters",
      "calibration/pressure-calibrators",
      "calibration/temperature-calibrators",
      "electrical/clamp-meters",
      "electrical/digital-multimeters",
      "insulation-resistance-battery/insulation-resistance-testers",
      "power-energy/power-energy-loggers",
    ],
    solutions: [
      "electrical-testing",
      "audits-assessments",
      "condition-monitoring",
    ],
    highlight: {
      kind: "Service",
      title: "Thermographic survey",
      description: "Find hot joints before they stop a shift",
      href: "/services/thermography",
    },
    story: {
      kind: "Guide",
      title: "What a good thermal survey looks like",
      description: "A hot spot without a load figure is not a finding",
      href: "/blog/thermographic-survey-what-to-expect",
    },
  },
  {
    slug: "healthcare-pharma",
    name: "Healthcare & pharma",
    icon: HeartPulse,
    products: [
      "pharma-health-biomedical/biomedical-test-equipment",
      "pharma-health-biomedical/radiation-measurement",
      "hvac-clean-rooms/temperature-humidity-meters",
      "hvac-clean-rooms/humidity-data-loggers",
      "hvac-clean-rooms/airflow-meters",
      "hvac-clean-rooms/indoor-air-quality",
      "calibration/temperature-calibrators",
      "calibration/pressure-calibrators",
      "calibration/ph-meters",
      "calibration/data-acquisition",
      "electrical/electrical-testers",
    ],
    solutions: ["healthcare", "analytical-labs", "audits-assessments"],
    highlight: solution(
      "healthcare",
      "Healthcare & pharma solutions",
      "Medical device testing, HVAC validation, calibration",
    ),
    story: {
      kind: "Guide",
      title: "How to read a calibration certificate",
      description: "What an auditor checks first",
      href: "/blog/reading-a-calibration-certificate",
    },
  },
  {
    slug: "oil-gas",
    name: "Oil, gas & chemical",
    icon: Flame,
    products: [
      "hvac-clean-rooms/gas-detectors",
      "hvac-clean-rooms/flue-gas-analysers",
      "fault-testing-diagnostics/leak-detection",
      "calibration/pressure-calibrators",
      "calibration/process-calibrators",
      "calibration/ma-loop-calibrators",
      "calibration/flow-calibrators",
      "calibration/multifunction-calibrators",
      "temperature-meters/thermal-imaging-cameras",
      "temperature-meters/infrared-thermometers",
      "mechanical-maintenance/vibration-meters",
      "civil-equipment/geophysical-survey",
    ],
    solutions: [
      "condition-monitoring",
      "metal-weld-coating",
      "test-benches",
      "civil-ndt",
    ],
    highlight: solution(
      "condition-monitoring",
      "Condition monitoring",
      "Gas, corrosion, valve and steam trap monitoring",
    ),
    story: fallbackFeatures.story,
  },
  {
    slug: "manufacturing",
    name: "Manufacturing",
    icon: Factory,
    products: [
      "electrical/clamp-meters",
      "electrical/digital-multimeters",
      "electrical/oscilloscopes",
      "electrical/phase-rotation-indicators",
      "mechanical-maintenance/vibration-meters",
      "hvac-clean-rooms/tachometers",
      "temperature-meters/thermal-imaging-cameras",
      "temperature-meters/infrared-thermometers",
      "power-energy/power-quality-analyzers",
      "power-energy/power-quality-clamp-meters",
      "insulation-resistance-battery/insulation-resistance-testers",
      "calibration/process-calibrators",
    ],
    solutions: [
      "condition-monitoring",
      "electrical-testing",
      "audits-assessments",
      "test-benches",
    ],
    highlight: solution(
      "condition-monitoring",
      "Condition monitoring",
      "Vibration, oil and power quality programmes",
    ),
    story: {
      kind: "Guide",
      title: "What a good thermal survey looks like",
      description: "A hot spot without a load figure is not a finding",
      href: "/blog/thermographic-survey-what-to-expect",
    },
  },
  {
    slug: "construction",
    name: "Construction & infrastructure",
    icon: HardHat,
    products: [
      "civil-equipment/geophysical-survey",
      "civil-equipment/as-built-drawing",
      "civil-equipment/civil-accessories",
      "electrical/installation-testers",
      "education-research/loop-rcd-testing",
      "insulation-resistance-battery/insulation-resistance-testers",
      "insulation-resistance-battery/earth-ground-resistance-testers",
      "insulation-resistance-battery/earth-ground-clamp-meters",
      "lightning-protection/lightning-conductors",
      "lightning-protection/surge-protection-devices",
      "hvac-clean-rooms/moisture-meters",
      "fault-testing-diagnostics/cable-locators",
    ],
    solutions: ["civil-ndt", "electrical-testing", "lightning-protection"],
    highlight: solution(
      "civil-ndt",
      "Civil & structural NDT",
      "Concrete, rebar, pile and bridge assessment",
    ),
    story: {
      kind: "Guide",
      title: "Geophysical survey: when do you need one?",
      description: "Before you dig, drill or build",
      href: "/blog/geophysical-survey",
    },
  },
  {
    slug: "food-beverage",
    name: "Food & beverage",
    icon: Utensils,
    products: [
      "temperature-meters/infrared-thermometers",
      "temperature-meters/contact-thermometers",
      "temperature-meters/temperature-probes",
      "hvac-clean-rooms/temperature-humidity-meters",
      "hvac-clean-rooms/humidity-data-loggers",
      "hvac-clean-rooms/water-quality-meters",
      "hvac-clean-rooms/moisture-meters",
      "pharma-health-biomedical/cooking-oil-ph",
      "calibration/ph-meters",
      "calibration/temperature-calibrators",
    ],
    solutions: [
      "analytical-labs",
      "condition-monitoring",
      "audits-assessments",
    ],
    highlight: solution(
      "analytical-labs",
      "Analytical labs",
      "Food, water and chemical testing labs",
    ),
    story: fallbackFeatures.story,
  },
  {
    slug: "metrology-labs",
    name: "Metrology & testing labs",
    icon: Microscope,
    products: [
      "calibration/temperature-calibrators",
      "calibration/pressure-calibrators",
      "calibration/electrical-calibrators",
      "calibration/multifunction-calibrators",
      "calibration/process-calibrators",
      "calibration/ma-loop-calibrators",
      "calibration/flow-calibrators",
      "calibration/data-acquisition",
      "calibration/calibration-accessories",
      "calibration/ph-meters",
      "electrical/impedance-analyzers",
      "electrical/oscilloscopes",
    ],
    solutions: ["test-benches", "analytical-labs"],
    highlight: solution(
      "test-benches",
      "Automated test benches",
      "Pressure, temperature, electrical and flow",
    ),
    story: {
      kind: "Guide",
      title: "How to read a calibration certificate",
      description: "What an auditor checks first",
      href: "/blog/reading-a-calibration-certificate",
    },
  },
  {
    slug: "research-education",
    name: "Research & education",
    icon: GraduationCap,
    products: [
      "education-research/loop-rcd-testing",
      "electrical/oscilloscopes",
      "electrical/digital-multimeters",
      "electrical/impedance-analyzers",
      "calibration/data-acquisition",
      "calibration/multifunction-calibrators",
      "power-energy/power-analyzers",
      "networking/installation-test",
      "hvac-clean-rooms/indoor-air-quality",
      "renewable-energy/solar-panels",
    ],
    solutions: ["test-benches", "analytical-labs", "network-analysis"],
    highlight: {
      kind: "Solution",
      title: "Lab setup for institutions",
      description: "Training benches and test equipment",
      href: "/solutions/analytical-labs",
    },
    story: fallbackFeatures.story,
  },
  {
    slug: "transportation",
    name: "Transportation",
    icon: TrainFront,
    products: [
      "electrical/borescopes",
      "temperature-meters/thermal-imaging-cameras",
      "mechanical-maintenance/vibration-meters",
      "mechanical-maintenance/battery-analyzers",
      "hvac-clean-rooms/tachometers",
      "hvac-clean-rooms/sound-level-meters",
      "electrical/clamp-meters",
      "civil-equipment/geophysical-survey",
    ],
    solutions: ["metal-weld-coating", "civil-ndt", "condition-monitoring"],
    highlight: solution(
      "metal-weld-coating",
      "Metal, weld & coating inspection",
      "Ultrasonic, hardness and coating tests",
    ),
    story: fallbackFeatures.story,
  },
  {
    slug: "agriculture",
    name: "Agriculture & livestock",
    icon: Sprout,
    products: [
      "hvac-clean-rooms/moisture-meters",
      "hvac-clean-rooms/water-quality-meters",
      "calibration/ph-meters",
      "hvac-clean-rooms/temperature-humidity-meters",
      "hvac-clean-rooms/humidity-data-loggers",
      "hvac-clean-rooms/lux-meters",
      "renewable-energy/solar-panels",
      "renewable-energy/solar-street-lights",
    ],
    solutions: ["analytical-labs", "condition-monitoring"],
    highlight: solution(
      "analytical-labs",
      "Soil and water testing",
      "Lab setup and field testing",
    ),
    story: fallbackFeatures.story,
  },
  {
    slug: "firefighting",
    name: "Firefighting & rescue",
    icon: FireExtinguisher,
    products: [
      "temperature-meters/thermal-imaging-cameras",
      "temperature-meters/infrared-thermometers",
      "hvac-clean-rooms/gas-detectors",
      "hvac-clean-rooms/indoor-air-quality",
    ],
    solutions: ["audits-assessments", "condition-monitoring"],
    highlight: {
      kind: "Products",
      title: "Firefighting thermal cameras",
      description: "NFPA-compliant FLIR K-series",
      href: "/category/temperature-meters/thermal-imaging-cameras",
    },
    story: fallbackFeatures.story,
  },
];

export const industriesMenu: MegaMenuConfig = {
  groupsTitle: "Industries",
  featuredTitle: "Featured",
  groups: industries.map((i) => ({
    slug: i.slug,
    name: i.name,
    icon: i.icon,
    href: `/industries/${i.slug}`,
    items: productLinks(i.products),
    chips: { title: "Related solutions", links: solutionLinks(i.solutions) },
    featured: { highlight: i.highlight, story: liveStory(i.story) },
    footer: {
      title: "Talk to an engineer",
      description: `Tell us what your ${i.name} site needs`,
      href: `/contact?industry=${i.slug}`,
    },
  })),
};
