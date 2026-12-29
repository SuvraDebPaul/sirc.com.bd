// src/components/admin/catalogue/product-menu.tsx
// Quick changes to a product from the list: its availability, whether it's on the website,
// and a copy of it. Stays open until the change is saved, so a problem can be read.
"use client";

import type { ProductStatus, StockStatus } from "@db/enums";
import { Check } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { MoreMenu, menuEntry } from "@/components/admin/shared/lists/more-menu";
import {
  duplicateProduct,
  setProductStatus,
  setProductStock,
} from "@/lib/admin/catalogue/product-actions";
import { stockStatuses, stockStatusName } from "@/lib/admin/shared/labels";

const heading = "px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground";
const rule = "my-1.5 h-px bg-border/70";

const moves: { to: ProductStatus; label: string }[] = [
  { to: "ACTIVE", label: "Publish" },
  { to: "DRAFT", label: "Take off the website" },
  { to: "ARCHIVED", label: "Archive" },
];

export function ProductMenu({
  id,
  name,
  status,
  stock,
}: {
  id: string;
  name: string;
  status: ProductStatus;
  stock: StockStatus;
}) {
  return (
    <MoreMenu name={name} className="w-60">
      {(saves, pending) => (
        <>
          <Menu.Label className={heading}>
            Availability on the website
          </Menu.Label>
          <Menu.RadioGroup value={stock}>
            {stockStatuses.map((s) => (
              <Menu.RadioItem
                key={s}
                value={s}
                disabled={pending}
                onSelect={saves(() => setProductStock(id, s))}
                className={menuEntry}
              >
                {stockStatusName[s]}
                <Menu.ItemIndicator>
                  <Check className="size-4 text-primary" aria-hidden="true" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className={rule} />
          {moves
            .filter((m) => m.to !== status)
            .map((m) => (
              <Menu.Item
                key={m.to}
                disabled={pending}
                onSelect={saves(() => setProductStatus(id, m.to))}
                className={menuEntry}
              >
                {status === "ARCHIVED" && m.to === "DRAFT"
                  ? "Move to drafts"
                  : m.label}
              </Menu.Item>
            ))}
          <Menu.Item
            disabled={pending}
            onSelect={saves(() => duplicateProduct(id))}
            className={menuEntry}
          >
            Make a copy
          </Menu.Item>
        </>
      )}
    </MoreMenu>
  );
}
