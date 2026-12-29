// src/app/(dashboard)/(writer)/layout.tsx
// Pages of the back office that fill the whole window: writing an article. Their addresses
// are under /admin like the others, without the menu and the top bar around them.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Back office", template: "%s | SIRC back office" },
  robots: { index: false, follow: false },
};

export default function WriterLayout({ children }: { children: ReactNode }) {
  return <main id="main">{children}</main>;
}
