// src/components/layout/footer/this-year.tsx
"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The current year; `saved` is the one in the saved page, until the browser has started. */
export function ThisYear({ saved }: { saved: number }) {
  return useSyncExternalStore(
    never,
    () => new Date().getFullYear(),
    () => saved,
  );
}
