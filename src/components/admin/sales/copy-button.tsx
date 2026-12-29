// src/components/admin/sales/copy-button.tsx
"use client";

import { CopyPlus } from "lucide-react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { btn } from "@/components/admin/shared/styles";
import type { useRun } from "@/components/admin/shared/use-run";

/** "Make a copy" of a document; the action opens the copy. */
export const CopyButton = ({
  copy,
  onCopy,
}: {
  copy: ReturnType<typeof useRun>;
  onCopy: () => Promise<{ error?: string } | undefined>;
}) => (
  <button
    type="button"
    disabled={copy.pending}
    onClick={() => copy.run(onCopy)}
    className={btn}
  >
    <BusyIcon busy={copy.pending} icon={CopyPlus} />
    Make a copy
  </button>
);
