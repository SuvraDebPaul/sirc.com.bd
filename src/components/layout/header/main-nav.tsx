// src/components/layout/header/main-nav.tsx
// The menu bar on wide screens. It arrives as plain links, which work at once and which search
// engines can follow. When the browser is idle it is replaced by the bar with the large menus
// (mega-nav.tsx); phones never load that part.
"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { navigationMenuTriggerStyle } from "@/components/ui/navigation-menu-style";
import { primaryLinks } from "@/config/site";
import { cn } from "@/lib/utils";
import { loadMenu, whenIdle } from "./load-menu";
import { barClass, EntryMark, entryClass, MENU_ENTRIES } from "./nav-entry";

export function MainNav() {
  const [megaNav, setMegaNav] = useState<ReactNode>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    let left = false;
    let started = false;
    const load = async () => {
      if (started || !wide.matches) return;
      started = true;
      try {
        const [{ MegaNav }, menu] = await Promise.all([
          import("./mega-nav"),
          loadMenu(),
        ]);
        const show = () => {
          if (!left) setMegaNav(<MegaNav menu={menu} />);
        };
        // Never take a link away from someone who is on it with the keyboard
        const plain = bar.current;
        if (plain?.contains(document.activeElement))
          plain.addEventListener("focusout", show, { once: true });
        else show();
      } catch {
        started = false; // the plain links keep working
      }
    };
    const cancel = whenIdle(load);
    const plain = bar.current;
    plain?.addEventListener("pointerenter", load);
    wide.addEventListener("change", load);
    return () => {
      left = true;
      cancel();
      plain?.removeEventListener("pointerenter", load);
      wide.removeEventListener("change", load);
    };
  }, []);

  if (megaNav) return megaNav;
  return (
    <nav
      ref={bar}
      aria-label="Main"
      className={cn(barClass, "max-w-max items-center")}
    >
      <ul className="flex flex-1 list-none items-center justify-center gap-0.5">
        {MENU_ENTRIES.map(({ label, href, icon: Icon, sections }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              className={cn(
                navigationMenuTriggerStyle(),
                entryClass,
                Icon && "gap-2 font-semibold",
              )}
            >
              {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
              {label}
              <EntryMark sections={sections} />{" "}
              <ChevronDown
                className="relative top-px ml-1 size-3"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
        {primaryLinks.map((link) => (
          <li
            key={link.href}
            className={cn(link.wideOnly && "hidden xl:block")}
          >
            <Link
              href={link.href}
              prefetch={false}
              className={cn(navigationMenuTriggerStyle(), entryClass)}
            >
              {link.label}
              <EntryMark sections={[link.href.slice(1)]} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
