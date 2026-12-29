// src/config/menus/resources-menu.ts
// Resources dropdown: Blog | Activities | Gallery. The lists come from the database (newest
// articles, published activities, published albums) and reach the header through /api/menu.

export type ResourceItem = {
  title: string;
  /** Small grey line under the title, e.g. "Calibration · 6 min read". */
  meta: string;
  href: string;
  /** Cover image; null shows a neutral placeholder. */
  image: string | null;
};

export type GalleryAlbumLink = {
  title: string;
  href: string;
  /** A small cover photo URL, already sized; null shows a placeholder tile. */
  image: string | null;
};

/** The published activities and albums it shows. */
export type ResourcesMenuData = {
  activities: ResourceItem[];
  albums: GalleryAlbumLink[];
};

export const resourcesMenu = {
  blog: { title: "Blog", href: "/blog" },
  activities: { title: "Activities", href: "/activities" },
  gallery: { title: "Gallery", href: "/gallery" },
} as const;

/** How many activities and albums the dropdown shows. */
export const RESOURCES_MENU_LIMIT = { activities: 4, albums: 4 } as const;
