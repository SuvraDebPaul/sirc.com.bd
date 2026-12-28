// src/components/admin/product-menu.tsx
// Quick changes to a product from the list: its availability, whether it's on the website,
// and a copy of it. Stays open until the change is saved, so a problem can be read.
"use client";

import { Check, Ellipsis, Loader2 } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { useState, useTransition } from "react";
import { stockStatuses, stockStatusName } from "@/lib/admin/labels";
import {
  duplicateProduct,
  setProductStatus,
  setProductStock,
} from "@/lib/admin/product-actions";
import type {
  ProductStatus,
  StockStatus,
} from "../../../generated/prisma/enums";
import { lineAction } from "./list-line";

const entry =
  "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-2 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted";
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
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const run = (save: () => Promise<{ error?: string } | undefined>) => {
    setError(undefined);
    start(async () => {
      const result = await save();
      if (result?.error) setError(result.error);
      else setOpen(false);
    });
  };
  /** Keeps the menu open while it saves. */
  const onSelect =
    (save: () => Promise<{ error?: string } | undefined>) => (e: Event) => {
      e.preventDefault();
      run(save);
    };

  return (
    <Menu.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setError(undefined);
      }}
    >
      <Menu.Trigger
        className={lineAction}
        title="More"
        aria-label={`More for ${name}`}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Ellipsis className="size-4" aria-hidden="true" />
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-busy={pending}
          className="z-50 w-60 rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          <Menu.Label className={heading}>
            Availability on the website
          </Menu.Label>
          <Menu.RadioGroup value={stock}>
            {stockStatuses.map((s) => (
              <Menu.RadioItem
                key={s}
                value={s}
                disabled={pending}
                onSelect={onSelect(() => setProductStock(id, s))}
                className={entry}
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
                onSelect={onSelect(() => setProductStatus(id, m.to))}
                className={entry}
              >
                {status === "ARCHIVED" && m.to === "DRAFT"
                  ? "Move to drafts"
                  : m.label}
              </Menu.Item>
            ))}
          <Menu.Item
            disabled={pending}
            onSelect={onSelect(() => duplicateProduct(id))}
            className={entry}
          >
            Make a copy
          </Menu.Item>
          {error ? (
            <p
              role="alert"
              className="px-2.5 py-2 text-[13px] text-destructive"
            >
              {error}
            </p>
          ) : null}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
