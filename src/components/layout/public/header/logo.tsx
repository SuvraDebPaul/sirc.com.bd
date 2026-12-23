// src/components/layout/public/header/logo.tsx
import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";

/**
 * Logo mark | divider | name + subtitle.
 * public/logo.png is 240×180 (4:3): shown 40px tall on mobile, 48px on desktop.
 * width/height = 2× the desktop size, so it stays sharp on high-DPI screens.
 * The text block hides at 1024–1279px, where the menu bar needs the room.
 */
export function Logo() {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className="flex shrink-0 items-center gap-3 max-[22.5rem]:gap-2"
    >
      <Image
        src="/logo.png"
        alt=""
        width={128}
        height={96}
        loading="eager"
        className="h-10 w-auto lg:h-12"
      />

      <span className="flex items-center gap-3 max-[22.5rem]:gap-2 lg:hidden xl:flex">
        <span aria-hidden="true" className="h-9 w-px bg-border" />
        <span className="flex flex-col leading-tight">
          <span className="font-heading text-base font-bold tracking-wide uppercase max-[22.5rem]:text-sm max-[22.5rem]:tracking-normal">
            {siteConfig.logoTitle}
          </span>
          <span className="text-xs text-muted-foreground max-[22.5rem]:text-[11px]">
            {siteConfig.logoSubtitle}
          </span>
        </span>
      </span>
    </Link>
  );
}
