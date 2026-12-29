// src/components/layout/header/mobile-menu.tsx
// The phone's menu button. The menu itself (mobile-sheet.tsx) loads when the browser is idle,
// or at the first touch if that comes sooner.
"use client";

import { Menu } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { loadMenu, whenIdle } from "./load-menu";
import type { MobileSheet } from "./mobile-sheet";

type Loaded = {
  Sheet: typeof MobileSheet;
  catalog: ComponentProps<typeof MobileSheet>["catalog"];
};

const load = async (): Promise<Loaded> => {
  const [{ MobileSheet: Sheet }, { catalog }] = await Promise.all([
    import("./mobile-sheet"),
    loadMenu(),
  ]);
  return { Sheet, catalog };
};

export function MobileMenu() {
  const [menu, setMenu] = useState<Loaded | null>(null);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (window.matchMedia("(min-width: 64rem)").matches) return;
    return whenIdle(() => {
      load().then(setMenu, () => {});
    });
  }, []);

  return (
    <>
      <Button
        ref={button}
        variant="ghost"
        size="icon"
        className="-ml-2 lg:hidden"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-busy={open && !menu}
        onClick={() => {
          setOpen(true);
          // Without a connection there is no menu to show: the products page lists everything
          if (!menu)
            load().then(setMenu, () => window.location.assign("/products"));
        }}
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>
      {menu ? (
        <menu.Sheet
          catalog={menu.catalog}
          open={open}
          onOpenChange={setOpen}
          onClosed={() => button.current?.focus()}
        />
      ) : null}
    </>
  );
}
