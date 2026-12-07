// src/components/admin/icon-picker.tsx
// A grid of radio buttons (form field "icon") over the shared icon set in
// config/category-icons.ts. Used by the category dialog and the solution form.
"use client";

import { type ReactNode, useState } from "react";
import { CATEGORY_ICONS, categoryIconNames } from "@/config/category-icons";

export function IconPicker({
  label,
  initial,
  error,
  hint,
}: {
  /** Id for the legend. */
  label: string;
  initial: string | null;
  error?: string;
  hint: string;
}) {
  const [picked, setPicked] = useState(initial ?? "");
  return (
    <fieldset className="space-y-1.5">
      <legend id={label} className="mb-1.5 text-sm font-medium">
        Icon
      </legend>
      <div className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto rounded-lg border p-1.5 sm:grid-cols-10">
        <IconChoice
          value=""
          title="Automatic"
          picked={picked}
          onPick={setPicked}
        >
          <span className="text-[10px] leading-none text-muted-foreground">
            Auto
          </span>
        </IconChoice>
        {categoryIconNames.map((name) => {
          const Icon = CATEGORY_ICONS[name];
          return (
            <IconChoice
              key={name}
              value={name}
              title={name.replace(/([a-z])([A-Z0-9])/g, "$1 $2")}
              picked={picked}
              onPick={setPicked}
            >
              <Icon className="size-4" aria-hidden="true" />
            </IconChoice>
          );
        })}
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </fieldset>
  );
}

function IconChoice({
  value,
  title,
  picked,
  onPick,
  children,
}: {
  value: string;
  title: string;
  picked: string;
  onPick: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label
      title={title}
      className="relative grid aspect-square cursor-pointer place-items-center rounded-md text-foreground/80 hover:bg-muted has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
    >
      <input
        type="radio"
        name="icon"
        value={value}
        checked={picked === value}
        onChange={() => onPick(value)}
        className="sr-only"
      />
      <span className="sr-only">{title}</span>
      {children}
    </label>
  );
}
