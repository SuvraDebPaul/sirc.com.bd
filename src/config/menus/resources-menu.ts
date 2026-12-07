// src/config/menus/resources-menu.ts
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
  /** Its list is the newest published articles (from the database). */
  blog: { title: string; href: string };
  activities: { title: string; href: string; items: ResourceItem[] };
  gallery: { title: string; href: string; albums: GalleryAlbum[] };
};

export const resourcesMenu: ResourcesMenuConfig = {
  blog: { title: "Blog", href: "/blog" },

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
