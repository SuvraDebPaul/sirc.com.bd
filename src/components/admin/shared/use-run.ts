// src/components/admin/shared/use-run.ts
"use client";

import { useState, useTransition } from "react";
import { answered } from "@/lib/forms/answered";

/** For a button that saves something: runs the action and keeps what went wrong. */
export function useRun() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (
    save: () => Promise<{ error?: string } | undefined>,
    /** After it worked. */
    done?: () => void,
  ) =>
    start(async () => {
      const res = await answered(save)();
      setError(res?.error ?? null);
      if (!res?.error) done?.();
    });
  return { run, pending, error };
}
