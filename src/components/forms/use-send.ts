// src/components/forms/use-send.ts
"use client";

import { useActionState, useRef } from "react";
import { AGAIN } from "@/lib/forms/again";
import { noAnswer } from "@/lib/forms/answered";

/**
 * useActionState for a form with `action={…}`, which React empties after every answer. When
 * none comes back, `unsent` makes the state that shows the message and puts back what was
 * typed. The next try then says it's another one: see lib/forms/again.
 */
export function useSend<S>(
  save: (prev: Awaited<S>, data: FormData) => Promise<S>,
  start: Awaited<S>,
  unsent: (message: string, data: FormData) => S,
) {
  const first = useRef<number>(null);
  return useActionState(async (prev: Awaited<S>, data: FormData) => {
    const now = Date.now();
    if (first.current) data.set(AGAIN, String(now - first.current));
    try {
      return await save(prev, data);
    } catch (e) {
      const { error } = noAnswer(e);
      first.current ??= now;
      return unsent(error, data);
    }
  }, start);
}
