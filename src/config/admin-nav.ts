// src/config/admin-nav.ts
// The back office's pages, grouped by job. Used by the sidebar (components/admin/admin-nav)
// and by page headers, which show the section's icon and group name.
import {
  ClipboardCheck,
  Factory,
  FileText,
  FolderTree,
  GalleryHorizontal,
  HardHat,
  Images,
  LayoutDashboard,
  type LucideIcon,
  Newspaper,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  Tags,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";

/** Live numbers shown as badges (see getNavCounts). */
export type NavCounts = { pendingOrders: number; newLeads: number };

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on this exact URL (the overview would match everything). */
  exact?: boolean;
  badge?: { count: keyof NavCounts; hint: string };
};

export type NavGroup = {
  /** Remembers the folded state; omitted for the unlabelled top group. */
  id?: string;
  label?: string;
  /** Shown to admins only (display only: the pages check the role themselves). */
  adminOnly?: boolean;
  items: NavItem[];
};

export const adminNavGroups: NavGroup[] = [
  {
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    items: [
      {
        href: "/admin/orders",
        label: "Orders",
        icon: ShoppingBag,
        badge: { count: "pendingOrders", hint: "to confirm" },
      },
      {
        href: "/admin/leads",
        label: "Quote requests",
        icon: FileText,
        badge: { count: "newLeads", hint: "waiting for a reply" },
      },
    ],
  },
  {
    id: "catalogue",
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/brands", label: "Brands", icon: Tags },
      {
        href: "/admin/featured",
        label: "Home slider",
        icon: GalleryHorizontal,
      },
    ],
  },
  {
    id: "services",
    label: "Services & solutions",
    items: [
      { href: "/admin/solutions", label: "Solutions", icon: Wrench },
      { href: "/admin/services", label: "Services", icon: ClipboardCheck },
      { href: "/admin/industries", label: "Industries", icon: Factory },
    ],
  },
  {
    id: "content",
    label: "Content",
    items: [
      { href: "/admin/posts", label: "Blog", icon: Newspaper },
      { href: "/admin/activities", label: "Activities", icon: HardHat },
      { href: "/admin/gallery", label: "Gallery", icon: Images },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    adminOnly: true,
    items: [
      { href: "/admin/staff", label: "Staff", icon: Users },
      { href: "/admin/legal", label: "Policies", icon: ScrollText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

/** Pages that aren't in the menu but still get a header icon. */
const extraSections: Record<string, { label: string; icon: LucideIcon }> = {
  "/admin/account": { label: "Your account", icon: UserRound },
};

/**
 * The menu entry a back-office URL belongs to ("/admin/products/123" → Products, in
 * Catalogue), for page headers. Null for unknown pages.
 */
export function adminSection(path: string) {
  const clean = path.split(/[?#]/)[0];
  for (const group of adminNavGroups) {
    for (const item of group.items) {
      if (
        item.exact
          ? clean === item.href
          : clean === item.href || clean.startsWith(`${item.href}/`)
      )
        return { label: item.label, icon: item.icon, group: group.label };
    }
  }
  const extra = extraSections[clean];
  return extra ? { ...extra, group: undefined } : null;
}
