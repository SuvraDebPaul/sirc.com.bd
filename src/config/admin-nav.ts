// src/config/admin-nav.ts
// The back office's pages, grouped by job. Used by the sidebar (components/admin/layout),
// where each group opens and closes, and by the search, the top bar and page headers.
import {
  Boxes,
  ChartColumn,
  ChartPie,
  ClipboardCheck,
  Contact,
  DatabaseBackup,
  Factory,
  FileMinus2,
  FileSignature,
  FileText,
  FolderTree,
  GalleryHorizontal,
  Hammer,
  HandCoins,
  Handshake,
  HardHat,
  Images,
  Landmark,
  LayoutDashboard,
  ListTodo,
  type LucideIcon,
  Newspaper,
  Package,
  Percent,
  PiggyBank,
  ReceiptText,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Tags,
  Truck,
  Undo2,
  UserRound,
  Users,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";

/** Live numbers shown as badges (see getNavCounts). */
export type NavCounts = {
  pendingOrders: number;
  newLeads: number;
  /** Accepted quotations not yet turned into orders. */
  acceptedQuotes: number;
  /** Customers to call back today or earlier. */
  followUps: number;
  /** Sent invoices past their due date. */
  overdueInvoices: number;
  /** Supplier bills past their due date. */
  billsDue: number;
  /** Challans dispatched but not yet confirmed delivered. */
  inTransit: number;
  /** Equipment received for repair and not looked at yet. */
  repairsToCheck: number;
  /** 1 when the nightly backup was missed (admins only). */
  backupLate: number;
};

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on this exact URL (the overview would match everything). */
  exact?: boolean;
  badge?: { count: keyof NavCounts; hint: string };
};

export type NavGroup = {
  /** Remembers whether it's open. The pages at the top have no group around them. */
  id?: string;
  label?: string;
  icon?: LucideIcon;
  /** The heading that this and the next groups with the same one stand under. */
  area?: string;
  /** Shown to admins only (display only: the pages check the role themselves). */
  adminOnly?: boolean;
  items: NavItem[];
};

export const adminNavGroups: NavGroup[] = [
  {
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/admin/todo", label: "To do", icon: ListTodo },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    icon: Handshake,
    area: "Business",
    items: [
      {
        href: "/admin/customers",
        label: "Customers",
        icon: Contact,
        badge: { count: "followUps", hint: "to follow up today" },
      },
      {
        href: "/admin/leads",
        label: "Leads",
        icon: FileText,
        badge: { count: "newLeads", hint: "waiting for a reply" },
      },
      {
        href: "/admin/quotations",
        label: "Quotations",
        icon: FileSignature,
        badge: {
          count: "acceptedQuotes",
          hint: "accepted, to invoice or turn into orders",
        },
      },
      {
        href: "/admin/orders",
        label: "Sales orders",
        icon: ShoppingBag,
        badge: { count: "pendingOrders", hint: "to confirm" },
      },
      {
        href: "/admin/deliveries",
        label: "Deliveries",
        icon: Truck,
        badge: { count: "inTransit", hint: "on the way" },
      },
      {
        href: "/admin/repairs",
        label: "Repairs",
        icon: Hammer,
        badge: { count: "repairsToCheck", hint: "to check" },
      },
      { href: "/admin/warranties", label: "Warranties", icon: ShieldCheck },
      {
        href: "/admin/invoices",
        label: "Invoices",
        icon: ReceiptText,
        badge: { count: "overdueInvoices", hint: "overdue" },
      },
      {
        href: "/admin/payments",
        label: "Payments received",
        icon: HandCoins,
      },
      { href: "/admin/credit-notes", label: "Credit notes", icon: FileMinus2 },
      { href: "/admin/refunds", label: "Refunds", icon: Undo2 },
    ],
  },
  {
    id: "purchases",
    label: "Purchases",
    icon: ShoppingCart,
    area: "Business",
    items: [
      { href: "/admin/suppliers", label: "Suppliers", icon: Warehouse },
      {
        href: "/admin/purchases",
        label: "Purchases",
        icon: ShoppingCart,
        badge: { count: "billsDue", hint: "bills overdue" },
      },
      { href: "/admin/stock", label: "Stock", icon: Boxes },
      {
        href: "/admin/supplier-payments",
        label: "Payments made",
        icon: Landmark,
      },
      { href: "/admin/expenses", label: "Expenses", icon: Wallet },
    ],
  },
  {
    id: "reports",
    label: "Accounts & reports",
    icon: ChartPie,
    area: "Business",
    adminOnly: true,
    items: [
      { href: "/admin/money", label: "Money accounts", icon: PiggyBank },
      {
        href: "/admin/reports",
        label: "Business reports",
        icon: ChartColumn,
      },
      { href: "/admin/vat", label: "VAT", icon: Percent },
    ],
  },
  {
    id: "catalogue",
    label: "Catalogue",
    icon: Package,
    area: "Website",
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
    icon: Wrench,
    area: "Website",
    items: [
      { href: "/admin/solutions", label: "Solutions", icon: Wrench },
      { href: "/admin/services", label: "Services", icon: ClipboardCheck },
      { href: "/admin/industries", label: "Industries", icon: Factory },
    ],
  },
  {
    id: "content",
    label: "Content",
    icon: Newspaper,
    area: "Website",
    items: [
      { href: "/admin/posts", label: "Blog", icon: Newspaper },
      { href: "/admin/activities", label: "Activities", icon: HardHat },
      { href: "/admin/gallery", label: "Gallery", icon: Images },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    icon: SlidersHorizontal,
    area: "System",
    adminOnly: true,
    items: [
      { href: "/admin/staff", label: "Staff", icon: Users },
      { href: "/admin/legal", label: "Policies", icon: ScrollText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
      {
        href: "/admin/backups",
        label: "Backups",
        icon: DatabaseBackup,
        badge: { count: "backupLate", hint: "overdue" },
      },
    ],
  },
];

/** Remembers which groups are open (components/admin/layout/open-groups). */
export const NAV_COOKIE = "sirc_nav";
/** Open until someone chooses otherwise: the daily work. */
export const NAV_OPEN_FIRST = "sales";

/** What the top bar's "New" menu and the search offer to start. */
export const newDocuments: { label: string; href: string; section: string }[] =
  [
    ["Quotation", "quotations"],
    ["Lead", "leads"],
    ["Invoice", "invoices"],
    ["Delivery challan", "deliveries"],
    ["Repair job", "repairs"],
    ["Repair warranty", "warranties"],
    ["Payment received", "payments"],
    ["Purchase", "purchases"],
    ["Expense", "expenses"],
    ["Product", "products"],
  ].map(([label, page]) => ({
    label,
    href: `/admin/${page}/new`,
    section: `/admin/${page}`,
  }));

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
