// src/config/menus/resources-menu.ts
import { isLiveLink } from "@/content/blog";

export type ResourceItem = {
  title: string;
  /** Small grey line under the title, e.g. "Calibration · 6 min read". */
  meta: string;
  href: string;
};

export type GalleryAlbum = {
  title: string;
  href: string;
  /** Path under /public, e.g. "/images/gallery/site-testing.webp". Omit to show a placeholder tile. */
  image?: string;
};

export type ResourcesMenuConfig = {
  blog: { title: string; href: string; items: ResourceItem[] };
  activities: { title: string; href: string; items: ResourceItem[] };
  gallery: { title: string; href: string; albums: GalleryAlbum[] };
};

export const resourcesMenu: ResourcesMenuConfig = {
  /**
   * First three are the written posts from the old sirc-engineering repo.
   * The last two are planned guides already promoted in the Products menu.
   */
  blog: {
    title: "Blog",
    href: "/blog",
    items: [
      {
        title: "How often should your instruments be calibrated?",
        meta: "Calibration · 6 min read",
        href: "/blog/how-often-should-instruments-be-calibrated",
      },
      {
        title: "How to read a calibration certificate",
        meta: "Quality · 8 min read",
        href: "/blog/reading-a-calibration-certificate",
      },
      {
        title: "Thermographic surveys: what a good one looks like",
        meta: "Inspection · 7 min read",
        href: "/blog/thermographic-survey-what-to-expect",
      },
      {
        title: "How to choose a digital multimeter",
        meta: "Buying guide",
        href: "/blog/digital-multimeter-guide",
      },
      {
        title: "Fluke 1503 vs 1507: which insulation tester?",
        meta: "Comparison",
        href: "/blog/fluke-1503-vs-1507",
      },
    ].filter((i) => isLiveLink(i.href)), // planned guides appear once published
  },

  /** Source: uniqueprime.com.bd/activities (the four real entries; placeholders skipped). */
  activities: {
    title: "Activities",
    href: "/activities",
    items: [
      {
        title: "Transformer testing",
        meta: "Field testing",
        href: "/activities/transformer-testing",
      },
      {
        title: "Earth ground testing",
        meta: "Field testing",
        href: "/activities/earth-ground-testing",
      },
      {
        title: "Thermal inspection",
        meta: "Inspection",
        href: "/activities/thermal-inspection",
      },
      {
        title: "Energy audit",
        meta: "Audit",
        href: "/activities/energy-audit",
      },
    ],
  },

  /** Placeholder albums: add `image` once the business supplies its own photos. */
  gallery: {
    title: "Gallery",
    href: "/gallery",
    albums: [
      { title: "On-site testing", href: "/gallery#on-site-testing" },
      { title: "Calibration lab", href: "/gallery#calibration-lab" },
      { title: "Inspections", href: "/gallery#inspections" },
      { title: "Training & events", href: "/gallery#training-events" },
    ],
  },
};
