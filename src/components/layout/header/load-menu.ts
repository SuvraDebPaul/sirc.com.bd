// src/components/layout/header/load-menu.ts
// Fetches the menus once per visit, however often they are asked for.
import type { SiteMenu } from "@/lib/content/site-menu";

let menu: Promise<SiteMenu> | null = null;

export function loadMenu(): Promise<SiteMenu> {
  menu ??= fetch("/api/menu")
    .then((answer) => {
      if (!answer.ok) throw new Error(`Menu: ${answer.status}`);
      return answer.json() as Promise<SiteMenu>;
    })
    .catch((error) => {
      menu = null; // the next try starts afresh
      throw error;
    });
  return menu;
}

/** Runs `task` once the browser has nothing more important to do. */
export function whenIdle(task: () => void): () => void {
  if (typeof requestIdleCallback === "undefined") {
    const timer = setTimeout(task, 300);
    return () => clearTimeout(timer);
  }
  const id = requestIdleCallback(task, { timeout: 2500 });
  return () => cancelIdleCallback(id);
}
