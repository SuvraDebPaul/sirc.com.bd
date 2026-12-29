// src/lib/content/site-menu.ts
// Everything the header's large menus show, in one answer: /api/menu. The header fetches it
// just after a page has loaded, so no page has to carry it.
import "server-only";
import type { IndustrySummary } from "@/config/menus/industries-menu";
import type { LivePosts } from "@/config/menus/menu-features";
import type { ResourcesMenuData } from "@/config/menus/resources-menu";
import { RESOURCES_MENU_LIMIT } from "@/config/menus/resources-menu";
import type { SolutionSummary } from "@/config/menus/solutions-menu";
import { type CatalogMenuItem, getCatalogMenu } from "@/lib/catalog/menu";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
import { albumHref, getPublishedAlbums } from "@/lib/content/gallery";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getLivePosts } from "@/lib/content/posts";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";

export type SiteMenu = {
  catalog: CatalogMenuItem[];
  solutions: SolutionSummary[];
  industries: IndustrySummary[];
  posts: LivePosts;
  resources: ResourcesMenuData;
};

/** Every part is cached and refreshed when the catalogue or its content is saved. */
export async function getSiteMenu(): Promise<SiteMenu> {
  const [catalog, solutions, industries, posts, activities, albums] =
    await Promise.all([
      getCatalogMenu(),
      getPublishedSolutions(),
      getPublishedIndustries(),
      getLivePosts(),
      getPublishedActivities(),
      getPublishedAlbums(),
    ]);
  return {
    catalog,
    solutions,
    industries,
    posts,
    resources: {
      activities: activities
        .slice(0, RESOURCES_MENU_LIMIT.activities)
        .map((a) => ({
          title: a.title,
          meta: a.kind,
          href: activityHref(a.slug),
          image: a.coverImage,
        })),
      albums: albums.slice(0, RESOURCES_MENU_LIMIT.albums).map((a) => {
        const cover = a.photos[0].url;
        return {
          title: a.title,
          href: albumHref(a.slug),
          image: isCloudinaryUrl(cover)
            ? cloudinaryLoader({ src: cover, width: 400, quality: undefined })
            : cover,
        };
      }),
    },
  };
}
