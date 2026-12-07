// src/components/admin/admin-nav.tsx
// Back-office navigation: a fixed sidebar on desktop, a slide-in sheet on mobile.
"use client";

import {
  ClipboardCheck,
  ExternalLink,
  Factory,
  FileText,
  FolderTree,
  GalleryHorizontal,
  HardHat,
  Images,
  LayoutDashboard,
  Menu,
  Newspaper,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/leads", label: "Quote requests", icon: FileText },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/brands", label: "Brands", icon: Tags },
  { href: "/admin/featured", label: "Home slider", icon: GalleryHorizontal },
  { href: "/admin/posts", label: "Blog", icon: Newspaper },
  { href: "/admin/solutions", label: "Solutions", icon: Wrench },
  { href: "/admin/services", label: "Services", icon: ClipboardCheck },
  { href: "/admin/industries", label: "Industries", icon: Factory },
  { href: "/admin/activities", label: "Activities", icon: HardHat },
  { href: "/admin/gallery", label: "Gallery", icon: Images },
  { href: "/admin/staff", label: "Staff", icon: Users, adminOnly: true },
  {
    href: "/admin/legal",
    label: "Policies",
    icon: ScrollText,
    adminOnly: true,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: Settings,
    adminOnly: true,
  },
];

function NavLinks({
  pathname,
  admin,
  wrap,
}: {
  /** Shows admin-only pages (display only: the pages check the role themselves). */
  admin?: boolean;
  /** Null while the URL isn't known yet (prerendered shell): nothing highlighted. */
  pathname: string | null;
  wrap?: (link: ReactNode) => ReactNode;
}) {
  const w = wrap ?? ((l: ReactNode) => l);
  return (
    <ul className="space-y-1">
      {items
        .filter((i) => admin || !i.adminOnly)
        .map(({ href, label, icon: Icon, exact }) => {
          const active =
            pathname !== null &&
            (exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`));
          return (
            <li key={href}>
              {w(
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    active &&
                      "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </Link>,
              )}
            </li>
          );
        })}
      <li className="pt-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          View store
        </a>
      </li>
    </ul>
  );
}

/** Wrap in <Suspense fallback={<AdminSidebarNavShell />}>: the highlight needs the URL. */
export function AdminSidebarNav({ admin }: { admin: boolean }) {
  return (
    <nav aria-label="Back office">
      <NavLinks pathname={usePathname()} admin={admin} />
    </nav>
  );
}

export function AdminSidebarNavShell() {
  return (
    <nav aria-label="Back office">
      <NavLinks pathname={null} />
    </nav>
  );
}

export function AdminMobileNav({
  footer,
  admin,
}: {
  footer: ReactNode;
  admin: boolean;
}) {
  const pathname = usePathname();
  return (
    <Sheet>
      <SheetTrigger
        aria-label="Open menu"
        className="grid size-10 place-items-center rounded-lg hover:bg-muted"
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 p-0">
        <SheetHeader className="border-b">
          <SheetTitle>Back office</SheetTitle>
        </SheetHeader>
        <nav aria-label="Back office" className="flex-1 p-3">
          <NavLinks
            pathname={pathname}
            admin={admin}
            wrap={(l) => <SheetClose asChild>{l}</SheetClose>}
          />
        </nav>
        <div className="border-t p-3">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
