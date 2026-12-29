// src/components/layout/document.tsx
// The <html> and <body> around every page. The website and the back office each have a root
// layout of their own (with their own stylesheet), and both use this.
import { Geist_Mono, Inter, Roboto } from "next/font/google";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const heading = Inter({ subsets: ["latin"], variable: "--font-heading" });

const text = Roboto({ subsets: ["latin"], variable: "--font-sans" });

// Only for order numbers, the back office and code blocks: not preloaded on every page
const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

/**
 * A photo that can't be loaded leaves an empty place instead of the browser's broken-picture
 * sign (theme.css hides it). Runs before the page's own scripts, for every photo on it.
 */
const HIDE_BROKEN_PHOTOS =
  'document.addEventListener("error",function(e){var i=e.target;if(i.tagName==="IMG")i.dataset.broken=""},!0);document.addEventListener("load",function(e){var i=e.target;if(i.tagName==="IMG")delete i.dataset.broken},!0)';

export function Document({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full font-sans antialiased",
        text.variable,
        heading.variable,
        mono.variable,
      )}
    >
      <body className="flex min-h-full flex-col">
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed line of our own */}
        <script dangerouslySetInnerHTML={{ __html: HIDE_BROKEN_PHOTOS }} />
        {children}
      </body>
    </html>
  );
}
