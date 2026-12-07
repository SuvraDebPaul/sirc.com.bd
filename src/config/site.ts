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

/** Contact details as used on the site. Edited on /admin/settings (SiteSettings). */
export type ContactDetails = {
  /** For tel: links, e.g. "+8801335487308". */
  phone: string;
  /** As typed in the settings, e.g. "+880 1335-487308". */
  phoneDisplay: string;
  /** Digits only, with the country code: the format wa.me expects. */
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
};

/** Used until settings are saved in the back office. */
export const defaultContact: ContactDetails = {
  phone: "+8801335487308",
  phoneDisplay: "+8801335487308",
  whatsapp: "8801335487308",
  email: "sales@sirc.com.bd",
  address: "Chittagong, Bangladesh",
  hours: "Sat–Thu, 9:00–18:00",
};

/** Social profiles shown in the footer; links are set on /admin/settings. */
export const socialNetworks = [
  { key: "facebook", label: "Facebook" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "x", label: "X" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
] as const;

export type SocialKey = (typeof socialNetworks)[number]["key"];
export type SocialLink = { key: SocialKey; label: string; href: string };

/** "+880 1335-487308" -> "+8801335487308" (for tel: links). */
export const telNumber = (phone: string) =>
  (phone.trim().startsWith("+") ? "+" : "") + phone.replace(/\D/g, "");

/** A wa.me chat link for a WhatsApp number (digits only), with an optional message. */
export const whatsappLink = (number: string, message?: string) =>
  `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

/** Legal pages: footer bottom bar. */
export const legalLinks: NavLink[] = [
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms of service", href: "/terms" },
  { label: "Returns & refunds", href: "/returns" },
];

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
