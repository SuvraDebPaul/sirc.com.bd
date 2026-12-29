// src/components/admin/layout/open-groups.ts
// Which groups of the back-office menu are open. They stay the way they were left: the last
// choice is kept in a cookie, so the server draws the menu like that and nothing jumps when
// a page loads. Arriving on a page also opens its group.
import { useEffect, useSyncExternalStore } from "react";
import { NAV_COOKIE } from "@/config/admin-nav";

const YEAR = 365 * 24 * 60 * 60;
const listeners = new Set<() => void>();
/** The open groups, joined by dots; null until this page has changed them. */
let shown: string | null = null;
/** The group of the page we're on, so it opens on arrival only and can be closed again. */
let at: string | null = null;

const ids = (list: string) => list.split(".").filter(Boolean);
const withGroup = (list: string, group: string | null) =>
  group && !ids(list).includes(group) ? [...ids(list), group].join(".") : list;

function show(list: string) {
  if (list === shown) return;
  shown = list;
  for (const l of listeners) l();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function arrive(group: string | null, start: string) {
  if (group === at) return;
  at = group;
  if (group) show(withGroup(shown ?? start, group));
}

/** `current` is the group of the page you're on, `saved` what the cookie said. */
export function useOpenGroups(current: string | null, saved: string) {
  const start = withGroup(saved, current);
  const list = useSyncExternalStore(
    subscribe,
    () => shown ?? start,
    () => start,
  );
  useEffect(() => arrive(current, start), [current, start]);

  const open = new Set(ids(list));
  const toggle = (group: string) => {
    const next = open.has(group)
      ? ids(list).filter((id) => id !== group)
      : [...ids(list), group];
    show(next.join("."));
    // biome-ignore lint/suspicious/noDocumentCookie: no cookieStore in every browser yet
    document.cookie = `${NAV_COOKIE}=${next.join(".") || "none"}; path=/admin; max-age=${YEAR}; samesite=lax`;
  };
  return { open, toggle };
}
