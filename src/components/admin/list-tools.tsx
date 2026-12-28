// src/components/admin/list-tools.tsx
// Tabs, figures, search, confirmation line and "more" menu for lists that are in the page as a whole:
// choosing only hides lines, so it's instant.
"use client";

import { Ellipsis, Loader2, Search, X } from "lucide-react";
import Link from "next/link";
import { DropdownMenu as Menu } from "radix-ui";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { Figure, figureCard } from "./figure-cards";
import { lineAction } from "./list-line";
import { input, successNotice } from "./styles";

export function ListTab({
  label,
  count,
  pressed,
  onClick,
}: {
  label: string;
  count: number;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
        pressed &&
          "bg-primary/[0.09] text-primary hover:bg-primary/[0.09] hover:text-primary",
      )}
    >
      {label}
      <span
        className={cn(
          "text-xs tabular-nums",
          pressed ? "text-primary/80" : "text-muted-foreground/80",
        )}
      >
        {count}
      </span>
    </button>
  );
}

/** A figure that narrows the list to what it counts. */
export function FigureButton({
  label,
  n,
  note,
  none,
  pressed,
  onClick,
}: {
  label: string;
  n: number;
  note: string;
  /** Said when there are none. */
  none: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={!n}
      onClick={onClick}
      className={figureCard(pressed)}
    >
      <Figure label={label} value={n.toLocaleString("en-US")} empty={!n}>
        {n ? note : none}
      </Figure>
    </button>
  );
}

export const ListSearch = ({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) => (
  <search className="relative w-full sm:w-auto sm:max-w-sm sm:grow sm:basis-56">
    <Search
      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      aria-hidden="true"
    />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={label}
      aria-label={label}
      autoComplete="off"
      className={cn(
        input,
        "border-transparent bg-[#f7f5f5] pl-9 shadow-none hover:bg-[#f1eded] focus-visible:bg-background",
      )}
    />
  </search>
);

export const Notice = ({
  text,
  onClose,
}: {
  text: string;
  onClose: () => void;
}) => (
  <output className={successNotice}>
    {text}
    <button
      type="button"
      onClick={onClose}
      aria-label="Dismiss"
      className="-my-1 ml-auto grid size-7 shrink-0 place-items-center rounded-lg outline-none hover:bg-emerald-600/10 focus-visible:ring-2 focus-visible:ring-emerald-600/40"
    >
      <X className="size-4" aria-hidden="true" />
    </button>
  </output>
);

const entry =
  "flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted";

type MenuItem = {
  label: string;
  /** A page of the website, in a new tab… */
  site?: string;
  /** …or a page here… */
  href?: string;
  /** …or something that opens… */
  onSelect?: () => void;
  /** …or a change that's saved. The menu stays open until it is, to show a problem. */
  save?: () => Promise<{ error?: string } | undefined>;
  danger?: boolean;
};

/** The "…" at the end of a line. */
export function LineMenu({ name, items }: { name: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const run = (save: NonNullable<MenuItem["save"]>) => {
    setError(undefined);
    start(async () => {
      const result = await save();
      if (result?.error) setError(result.error);
      else setOpen(false);
    });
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
          className="z-50 w-56 rounded-xl border bg-background p-1.5 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          {items.map(({ label, site, href, onSelect, save, danger }) =>
            site || href ? (
              <Menu.Item key={label} asChild disabled={pending}>
                {site ? (
                  <a
                    href={site}
                    target="_blank"
                    rel="noopener"
                    className={entry}
                  >
                    {label}
                  </a>
                ) : (
                  <Link href={href ?? ""} className={entry}>
                    {label}
                  </Link>
                )}
              </Menu.Item>
            ) : (
              <Menu.Item
                key={label}
                disabled={pending}
                onSelect={(e) => {
                  if (!save) return onSelect?.();
                  e.preventDefault();
                  run(save);
                }}
                className={cn(entry, danger && "text-destructive")}
              >
                {label}
              </Menu.Item>
            ),
          )}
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
