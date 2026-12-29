// src/components/admin/settings/backup-now.tsx
"use client";

import { useState, useTransition } from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { heroPrimary } from "@/components/admin/shared/page/record-hero";
import { backUpNow } from "@/lib/admin/settings/backup-actions";

export function BackupNow() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  return (
    <div className="flex min-w-0 flex-col items-start gap-2 sm:max-w-80 sm:items-end sm:text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setResult(undefined);
            try {
              const r = await backUpNow();
              setResult(
                r.ok
                  ? { ok: true, text: "Done. The new backup is on the list." }
                  : { ok: false, text: r.error },
              );
            } catch {
              setResult({
                ok: false,
                text: "No answer from the server. Reload the page to see whether the backup was made.",
              });
            }
          })
        }
        className={heroPrimary}
      >
        <BusyIcon busy={pending} />
        {pending ? "Copying everything…" : "Back up now"}
      </button>
      <p
        role={result?.ok === false ? "alert" : "status"}
        className="text-[13px] text-foreground/85 empty:hidden"
      >
        {result?.text}
      </p>
    </div>
  );
}
