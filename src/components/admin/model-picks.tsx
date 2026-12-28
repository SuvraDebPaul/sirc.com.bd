// src/components/admin/model-picks.tsx
// The models of a slide in the order the home page shows them. Chosen ones on top; the
// products of the page the slide opens, and a search through all others, behind a button.
"use client";

import { Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { findSlideModels } from "@/lib/admin/slide-actions";
import type { SlideModel } from "@/lib/admin/slides";
import { cn } from "@/lib/utils";
import { NameTile } from "./list-line";
import { RowTools } from "./row-tools";
import { btn, input } from "./styles";

export function ModelPicks({
  models,
  max,
  shown,
  page,
  onChange,
}: {
  models: SlideModel[];
  max: number;
  /** How many of the published ones the slide has room for. */
  shown: number;
  /** The page the slide opens. */
  page?: { href: string; label: string };
  onChange: (models: SlideModel[]) => void;
}) {
  const [open, setOpen] = useState(!models.length);
  const live = models.filter((m) => m.live);
  const seen = new Set(live.slice(0, shown).map((m) => m.id));
  const behind = live.length - seen.size;
  const remove = (id: string) => onChange(models.filter((m) => m.id !== id));

  return (
    <div className="space-y-4">
      {models.length ? (
        <ol className="gap-x-8 sm:columns-2">
          {models.map((m, i) => (
            <li
              key={m.id}
              className="group flex min-h-14 break-inside-avoid items-center gap-3 border-b border-border/60 py-1"
            >
              <span
                aria-hidden="true"
                className="w-5 shrink-0 text-right text-[13px] text-muted-foreground tabular-nums"
              >
                {i + 1}
              </span>
              <NameTile
                name={m.label}
                image={m.image}
                className={cn(
                  "size-9 rounded-lg",
                  !seen.has(m.id) && "opacity-55",
                )}
              />
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-sm font-medium",
                    !seen.has(m.id) && "text-muted-foreground",
                  )}
                >
                  {m.label}
                </span>
                <span
                  className={cn(
                    "block truncate text-xs",
                    m.live ? "text-muted-foreground" : "text-amber-800",
                  )}
                >
                  {m.live ? m.name : "Not on the website, so left off"}
                </span>
              </span>
              <RowTools
                name={m.label}
                first={i === 0}
                last={i === models.length - 1}
                onMove={(by) => {
                  const next = [...models];
                  [next[i], next[i + by]] = [next[i + by], next[i]];
                  onChange(next);
                }}
                onRemove={() => remove(m.id)}
              />
            </li>
          ))}
        </ol>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={btn}
        >
          {open ? "Close the list" : "Add or remove models"}
        </button>
        <p className="text-xs text-muted-foreground">
          {!models.length
            ? "None chosen."
            : behind > 0
              ? `${models.length} chosen. The slide has room for the first ${seen.size}; the others are behind “View all”.`
              : `${models.length} chosen.`}
        </p>
      </div>

      {open ? (
        <Finder
          // Starts again for another page
          key={page?.href}
          page={page}
          chosen={new Set(models.map((m) => m.id))}
          room={max - models.length}
          onAdd={(more) => onChange([...models, ...more])}
          onRemove={remove}
        />
      ) : null}
    </div>
  );
}

function Finder({
  page,
  chosen,
  room,
  onAdd,
  onRemove,
}: {
  page?: { href: string; label: string };
  chosen: Set<string>;
  room: number;
  onAdd: (models: SlideModel[]) => void;
  onRemove: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ models: SlideModel[]; more: boolean }>();
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);
  const href = page?.href ?? "";
  const typed = q.trim().length > 1 ? q.trim() : "";

  useEffect(() => {
    const run = ++latest.current;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        const next = await findSlideModels(typed, href).catch(() => ({
          models: [],
          more: false,
        }));
        if (latest.current !== run) return; // a newer search is on its way
        setFound(next);
        setLoading(false);
      },
      typed ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [typed, href]);

  const models = found?.models ?? [];
  const left = models.filter((m) => !chosen.has(m.id));
  const n = `${found?.more ? "The first " : ""}${models.length}`;

  return (
    <div className="rounded-xl border">
      <div className="relative border-b p-2.5">
        <Search
          className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={q}
          // Looking something up isn't a change to save
          onChange={(e) => {
            e.stopPropagation();
            setQ(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder="Search by model, name, brand or category"
          aria-label="Search products to add"
          autoComplete="off"
          className={cn(input, "pl-9 shadow-none")}
        />
        {loading ? (
          <Loader2
            className="absolute top-1/2 right-5.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : null}
      </div>
      {models.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-3 text-[13px] text-muted-foreground">
            <p>
              {typed
                ? `${n} found`
                : `${n} on the page “${page?.label ?? "it opens"}”`}
            </p>
            {left.length > 1 ? (
              <button
                type="button"
                disabled={room < left.length}
                onClick={() => onAdd(left)}
                className="font-medium text-primary underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-50"
              >
                {room < left.length
                  ? `Room for ${room} more`
                  : `Add all ${left.length}`}
              </button>
            ) : null}
          </div>
          <ul className="max-h-96 overflow-y-auto overscroll-contain p-2">
            {models.map((m) => {
              const on = chosen.has(m.id);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!on && room <= 0}
                    onClick={() => (on ? onRemove(m.id) : onAdd([m]))}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset disabled:opacity-50"
                  >
                    <NameTile
                      name={m.label}
                      image={m.image}
                      className="size-9 rounded-lg"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {m.label}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {m.name}
                        {m.live ? "" : " · not on the website"}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium",
                        on
                          ? "border-primary/40 bg-primary/[0.07] text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {on ? "Added" : "Add"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : loading ? null : (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          {typed
            ? `No products match “${typed}”.`
            : page
              ? "That page has no products on the website yet. Search for the ones to add."
              : "Search for the products to add, or choose the page it opens first: its products are listed here."}
        </p>
      )}
    </div>
  );
}
