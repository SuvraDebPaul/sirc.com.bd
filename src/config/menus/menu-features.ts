// src/config/menus/menu-features.ts
export type FeatureKind = "Service" | "Solution" | "Products" | "Guide";

export type MenuFeature = {
  kind: FeatureKind;
  title: string;
  description: string;
  href: string;
  /** The article's cover, filled in by resolveStory. */
  image?: string | null;
};

/** What the "Featured" column shows for one category. */
export type CategoryFeatures = {
  /** Coloured card at the top: a service or solution we sell. */
  highlight: MenuFeature;
  /** Large card below: a guide / blog post that helps the buyer choose. */
  story: MenuFeature;
};

export const fallbackFeatures: CategoryFeatures = {
  highlight: {
    kind: "Service",
    title: "Calibration and testing",
    description: "Traceable certificates, on site or in our lab",
    href: "/services/calibration",
  },
  story: {
    kind: "Guide",
    title: "How often should instruments be calibrated?",
    description: "Twelve months is a habit, not a rule",
    href: "/blog/how-often-should-instruments-be-calibrated",
  },
};

/** Keyed by category slug from catalog-menu.ts. Missing slugs use `fallback`. */
export const menuFeatures: Record<string, CategoryFeatures> = {
  electrical: {
    highlight: {
      kind: "Service",
      title: "Multimeter and clamp meter calibration",
      description: "As-found and as-left values on every certificate",
      href: "/services/calibration",
    },
    story: {
      kind: "Guide",
      title: "How to choose a clamp meter",
      description: "AC or DC, True-RMS, jaw size and CAT rating",
      href: "/blog/how-to-choose-a-clamp-meter",
    },
  },
  "temperature-meters": {
    highlight: {
      kind: "Service",
      title: "Thermographic survey",
      description: "Find hot joints before they fail",
      href: "/services/thermography",
    },
    story: {
      kind: "Guide",
      title: "What a good thermal survey looks like",
      description: "A hot spot without a load figure is not a finding",
      href: "/blog/thermographic-survey-what-to-expect",
    },
  },
  calibration: {
    highlight: {
      kind: "Service",
      title: "Annual calibration contract",
      description: "Your whole instrument fleet on one schedule",
      href: "/services/calibration",
    },
    story: fallbackFeatures.story,
  },
  "hvac-clean-rooms": {
    highlight: {
      kind: "Solution",
      title: "HVAC and clean room validation",
      description: "Airflow, pressure and particle tests for GMP",
      href: "/solutions/healthcare#hvac-validation",
    },
    story: {
      kind: "Guide",
      title: "Indoor air quality: what to measure",
      description: "CO2, humidity, particles and airflow",
      href: "/blog/indoor-air-quality",
    },
  },
  "insulation-resistance-battery": {
    highlight: {
      kind: "Service",
      title: "Insulation and earth testing",
      description: "Certified reports for compliance and insurance",
      href: "/services/testing",
    },
    story: {
      kind: "Guide",
      title: "Fluke 1503 vs 1507: which insulation tester?",
      description: "Side-by-side for maintenance teams",
      href: "/blog/fluke-1503-vs-1507",
    },
  },
  "power-energy": {
    highlight: {
      kind: "Service",
      title: "Energy audit",
      description: "Power quality, harmonics and losses",
      href: "/services/energy-audit",
    },
    story: {
      kind: "Guide",
      title: "Power quality monitoring with the KEW 6315",
      description: "Setting up a logger that tells you something",
      href: "/blog/kew-6315-power-quality-analyzer",
    },
  },
  "fault-testing-diagnostics": {
    highlight: {
      kind: "Solution",
      title: "Cable fault location",
      description: "TDR pre-location, route tracing and pinpointing",
      href: "/solutions/cable-testing",
    },
    story: {
      kind: "Guide",
      title: "Underground cable faults: find them faster",
      description: "Pre-locate first, then pinpoint",
      href: "/blog/cable-fault-location",
    },
  },
  "mechanical-maintenance": {
    highlight: {
      kind: "Solution",
      title: "Condition monitoring",
      description: "Vibration, battery and oil analysis programmes",
      href: "/solutions/condition-monitoring",
    },
    story: {
      kind: "Guide",
      title: "Battery testing for UPS and substations",
      description: "Impedance trends beat single readings",
      href: "/blog/battery-testing",
    },
  },
  networking: {
    highlight: {
      kind: "Solution",
      title: "Network certification",
      description: "Copper and fibre certified to standard",
      href: "/solutions/network-analysis#network-certification",
    },
    story: {
      kind: "Guide",
      title: "Copper and fibre testing basics",
      description: "Verify, qualify or certify?",
      href: "/blog/network-testing-basics",
    },
  },
  "pharma-health-biomedical": {
    highlight: {
      kind: "Service",
      title: "Biomedical equipment calibration",
      description: "Hospital and lab equipment, on site",
      href: "/services/calibration",
    },
    story: {
      kind: "Guide",
      title: "How to read a calibration certificate",
      description: "What an auditor checks first",
      href: "/blog/reading-a-calibration-certificate",
    },
  },
  "civil-equipment": {
    highlight: {
      kind: "Solution",
      title: "Building and structure assessment",
      description: "Concrete NDT, rebar and crack mapping",
      href: "/solutions/civil-ndt",
    },
    story: {
      kind: "Guide",
      title: "Geophysical survey: when do you need one?",
      description: "Before you dig, drill or build",
      href: "/blog/geophysical-survey",
    },
  },
  "transformer-relay-testing": {
    highlight: {
      kind: "Service",
      title: "Transformer testing",
      description: "Oil, ratio, insulation and relay tests",
      href: "/activities/transformer-testing",
    },
    story: {
      kind: "Guide",
      title: "Transformer oil testing explained",
      description: "Breakdown voltage and what it tells you",
      href: "/blog/transformer-oil-testing",
    },
  },
  "lightning-protection": {
    highlight: {
      kind: "Service",
      title: "Lightning protection design",
      description: "Risk assessment, design and installation",
      href: "/solutions/lightning-protection",
    },
    story: {
      kind: "Guide",
      title: "Lightning protection in Bangladesh",
      description: "Why ESE systems are specified",
      href: "/blog/lightning-protection-bangladesh",
    },
  },
  "renewable-energy": {
    highlight: {
      kind: "Solution",
      title: "Solar performance testing",
      description: "IV curve, irradiance and thermal checks",
      href: "/solutions/electrical-testing#photovoltaic-testing",
    },
    story: {
      kind: "Guide",
      title: "Why solar plants underperform",
      description: "Soiling, mismatch and hot cells",
      href: "/blog/solar-performance",
    },
  },
  "education-research": {
    highlight: {
      kind: "Solution",
      title: "Lab setup for institutions",
      description: "Training benches and test equipment",
      href: "/solutions/analytical-labs",
    },
    story: {
      kind: "Guide",
      title: "Setting up a test bench or teaching lab",
      description: "What to buy first, and what can wait",
      href: "/blog/electrical-test-bench-setup",
    },
  },
};

/** The published articles, for menu cards that point at a post. */
export type LivePosts = {
  /** Every published post's cover image (or null), by slug. */
  covers: Record<string, string | null>;
  /** Newest first, a few only. */
  latest: {
    slug: string;
    title: string;
    category: string;
    readMinutes: number;
  }[];
};

/**
 * A guide card only links to a published post. If its post isn't published (yet), the
 * card shows the general calibration guide, or else the newest article, or else the
 * calibration service.
 */
export function resolveStory(
  story: MenuFeature,
  posts: LivePosts,
): MenuFeature {
  const live = (href: string) =>
    !href.startsWith("/blog/") || Object.hasOwn(posts.covers, href.slice(6));
  const withCover = (f: MenuFeature): MenuFeature => ({
    ...f,
    image: posts.covers[f.href.slice(6)] ?? null,
  });
  if (live(story.href)) return withCover(story);
  if (live(fallbackFeatures.story.href))
    return withCover(fallbackFeatures.story);
  const p = posts.latest[0];
  return p
    ? withCover({
        kind: "Guide",
        title: p.title,
        description: `${p.category} · ${p.readMinutes} min read`,
        href: `/blog/${p.slug}`,
      })
    : fallbackFeatures.highlight;
}

export const featuresFor = (slug: string): CategoryFeatures =>
  menuFeatures[slug] ?? fallbackFeatures;
