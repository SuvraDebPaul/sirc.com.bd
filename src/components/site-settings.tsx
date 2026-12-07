// src/components/site-settings.tsx
// Hands the settings from /admin/settings (phone, WhatsApp, delivery fees…) to client
// components. Server components call getSiteSettings() (lib/settings.ts) directly.
"use client";

import { createContext, type ReactNode, useContext } from "react";
import { defaultDelivery } from "@/config/commerce";
import { defaultCompany, defaultContact } from "@/config/site";
import type { SiteSettings } from "@/lib/settings";

const Settings = createContext<SiteSettings>({
  contact: defaultContact,
  company: defaultCompany,
  delivery: defaultDelivery,
  social: [],
});

export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: ReactNode;
}) {
  return <Settings value={settings}>{children}</Settings>;
}

export const useSiteSettings = () => useContext(Settings);
