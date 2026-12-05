// src/config/site.ts
export const siteConfig = {
  name: "S.I.R.C Engineering",
  tagline: "Test & measurement instruments",
  /** Text beside the logo in the header. */
  logoTitle: "SIRC Engineering",
  logoSubtitle: "Industrial Solutions Provider",
  /** Short "about" line used in the footer (and later as the default meta description). */
  description:
    "Test and measurement instruments, with calibration, testing and inspection services for industry across Bangladesh.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

// TODO: replace with the real business details before launch
export const contact = {
  phone: "+8801335487308",
  phoneDisplay: "+8801335487308",
  whatsapp: "8801335487308", // digits only, no "+": the format wa.me expects
  email: "sales@sirc.com.bd",
  address: "Chittagong, Bangladesh",
  hours: "Sat–Thu, 9:00–18:00",
} as const;

/**
 * Social profiles shown in the footer.
 * TODO: replace "#" with the real profile URLs before launch. Use "" to hide an icon.
 */
export const socialLinks = [
  { label: "Facebook", icon: "facebook", href: "#" },
  { label: "LinkedIn", icon: "linkedin", href: "#" },
  { label: "X", icon: "x", href: "#" },
  { label: "Instagram", icon: "instagram", href: "#" },
  { label: "YouTube", icon: "youtube", href: "#" },
] as const;

/** Legal pages: footer bottom bar. */
export const legalLinks: NavLink[] = [
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms of service", href: "/terms" },
  { label: "Returns & refunds", href: "/returns" },
];

export const whatsappUrl = (message?: string) =>
  `https://wa.me/${contact.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

export const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const brandHref = (name: string) => `/brand/${toSlug(name)}`;

export type NavLink = { label: string; href: string; wideOnly?: boolean };

/** Plain links after the dropdowns in the desktop menu bar. */
export const primaryLinks: NavLink[] = [{ label: "Contact", href: "/contact" }];

/** Brand counts from the catalogue scrape; for the future /brands page. */
export const topBrands = [
  { name: "Fluke", count: 404 },
  { name: "Hioki", count: 329 },
  { name: "Extech", count: 255 },
  { name: "FLIR", count: 184 },
  { name: "Testo", count: 135 },
  { name: "Amprobe", count: 123 },
  { name: "Kyoritsu", count: 113 },
  { name: "Lutron", count: 102 },
  { name: "UNI-T", count: 68 },
  { name: "Megger", count: 67 },
  { name: "Sanwa", count: 64 },
];
