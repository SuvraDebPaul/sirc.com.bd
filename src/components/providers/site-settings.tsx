// src/components/providers/site-settings.tsx
// Hands the settings from /admin/settings that forms in the browser need (phone, WhatsApp,
// delivery fees) to client components. Everything here is sent with every page, so keep it
// short; server components call getSiteSettings() (lib/settings.ts) directly.
"use client";

import { createContext, type ReactNode, useContext } from "react";
import { defaultDelivery } from "@/config/commerce";
import { defaultContact } from "@/config/site";
import type { SiteSettings } from "@/lib/settings";

type BrowserSettings = Pick<SiteSettings, "contact" | "delivery">;

const Settings = createContext<BrowserSettings>({
  contact: defaultContact,
  delivery: defaultDelivery,
});

export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: BrowserSettings;
  children: ReactNode;
}) {
  return <Settings value={settings}>{children}</Settings>;
}

export const useSiteSettings = () => useContext(Settings);
