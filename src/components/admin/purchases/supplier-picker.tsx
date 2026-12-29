// src/components/admin/purchases/supplier-picker.tsx
"use client";

import { Warehouse } from "lucide-react";
import { useState } from "react";
import { ErrorText } from "@/components/admin/shared/forms/fields";
import {
  PickedRow,
  SearchPicker,
} from "@/components/admin/shared/forms/search-picker";
import { searchSuppliers } from "@/lib/admin/purchases/supplier-actions";
import type { SupplierHit } from "@/lib/purchases/form";

/** Picking a supplier on file. */
export function SupplierPicker({
  label,
  picked,
  onPick,
  locked,
  footer,
  error,
}: {
  /** Over the box, where the section isn't called Supplier already. */
  label?: string;
  picked:
    | { id: string; label: string; note?: string | null }
    | null
    | undefined;
  onPick: (s: SupplierHit) => void;
  /** It can't be changed any more. */
  locked?: boolean;
  footer?: string;
  error?: string;
}) {
  const [changing, setChanging] = useState(false);
  return (
    <div className="space-y-1.5 sm:col-span-2">
      {label ? <p className="text-sm font-medium">{label}</p> : null}
      {picked && !changing ? (
        <PickedRow
          icon={Warehouse}
          href={`/admin/suppliers/${picked.id}`}
          label={picked.label}
          note={picked.note ?? undefined}
          onChange={locked ? undefined : () => setChanging(true)}
        />
      ) : (
        <SearchPicker
          search={searchSuppliers}
          title={(s) => s.name}
          detail={(s) =>
            [s.country, s.currency, s.people[0]].filter(Boolean).join(" · ")
          }
          initials
          onPick={(s) => {
            setChanging(false);
            onPick(s);
          }}
          onLeave={() => setChanging(false)}
          placeholder="Select a supplier: name, country, phone or email"
          recent="Recent suppliers"
          footer={footer}
          autoFocus={changing}
          invalid={Boolean(error)}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
