// src/components/admin/layout/quick-find.tsx
// The top bar's search (Ctrl K): jumps to a page, starts a new document, or finds a
// customer, document or product by name or number.
"use client";

import { ArrowRight, Loader2, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useId, useRef, useState } from "react";
import { adminNavGroups, adminSection, newDocuments } from "@/config/admin-nav";
import { type Found, quickFind } from "@/lib/admin/shared/find-actions";
import { cn } from "@/lib/utils";

type Hit = Found & { group: string; create?: boolean };

const matches = (label: string, q: string) =>
  q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => label.toLowerCase().includes(w));

export function QuickFind({ admin }: { admin: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; rows: Found[] }>({
    q: "",
    rows: [],
  });
  const [at, setAt] = useState(0);
  const list = useId();
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const term = q.trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    // Wait for a pause in the typing
    const timer = setTimeout(async () => {
      const rows = await quickFind(term).catch(() => []);
      // A slower, older answer must not replace a newer one
      if (live) setFound({ q: term, rows });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term]);

  const searching = term.length >= 2 && found.q !== term;
  const pages: Hit[] = adminNavGroups
    .filter((g) => admin || !g.adminOnly)
    .flatMap((g) => g.items)
    .filter((i) => matches(i.label, term))
    .map((i) => ({
      section: i.href,
      href: i.href,
      title: i.label,
      detail: "",
      group: "Go to",
    }));
  const create: Hit[] = newDocuments
    .filter((d) => matches(`new ${d.label}`, term))
    .map((d) => ({
      section: d.section,
      href: d.href,
      title: `New ${d.label.toLowerCase()}`,
      detail: "",
      group: "Create",
      create: true,
    }));
  const records: Hit[] = (term.length >= 2 ? found.rows : []).map((r) => ({
    ...r,
    group: adminSection(r.section)?.label ?? "",
  }));
  // What was typed is most likely a record; an empty box is a menu
  const hits = term
    ? [...records, ...create.slice(0, 3), ...pages.slice(0, 5)]
    : [...create, ...pages.slice(0, 8)];
  const active = Math.min(at, Math.max(0, hits.length - 1));

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQ("");
      setAt(0);
    }
  };
  const go = (h: Hit | undefined) => {
    if (!h) return;
    close(false);
    router.push(h.href);
  };
  const move = (to: number) => {
    setAt(to);
    box.current
      ?.querySelector(`[data-hit="${to}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  return (
    <Dialog.Root open={open} onOpenChange={close}>
      <Dialog.Trigger className="group flex size-10 items-center justify-center gap-2.5 rounded-xl text-sm text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:h-10 md:w-52 md:justify-start md:border md:bg-muted md:px-3 md:hover:border-foreground/25 xl:w-80">
        <Search className="size-5 shrink-0 md:size-4" aria-hidden="true" />
        <span className="truncate max-md:sr-only">Search or jump to…</span>
        <kbd className="ml-auto hidden rounded-md bg-foreground/10 px-1.5 font-sans text-[11px] leading-5 font-medium whitespace-nowrap xl:block">
          Ctrl K
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 data-open:animate-in data-open:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[min(38rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-98"
        >
          <Dialog.Title className="sr-only">
            Search the back office
          </Dialog.Title>
          <div className="flex items-center gap-3 border-b px-4">
            {searching ? (
              <Loader2
                className="size-4 shrink-0 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <Search
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <input
              role="combobox"
              aria-expanded={hits.length > 0}
              aria-controls={list}
              aria-activedescendant={
                hits.length ? `${list}-${active}` : undefined
              }
              aria-label="Search"
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              value={q}
              placeholder="Customer, document number, product or page"
              onChange={(e) => {
                setQ(e.target.value);
                setAt(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  if (hits.length)
                    move(
                      (active +
                        (e.key === "ArrowDown" ? 1 : -1) +
                        hits.length) %
                        hits.length,
                    );
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(hits[active]);
                }
              }}
              className="h-13 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground/70 sm:text-sm"
            />
          </div>
          <div
            ref={box}
            id={list}
            role="listbox"
            aria-label="Results"
            className="min-h-0 flex-1 overflow-y-auto p-2"
          >
            {hits.map((h, i) => {
              const Icon = h.create ? Plus : adminSection(h.section)?.icon;
              return (
                <div key={`${h.group}${h.href}`} role="presentation">
                  {h.group !== hits[i - 1]?.group ? (
                    <p
                      role="presentation"
                      className="px-2.5 pt-2.5 pb-1 text-xs font-medium text-muted-foreground"
                    >
                      {h.group}
                    </p>
                  ) : null}
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: the input handles the keys */}
                  <div
                    id={`${list}-${i}`}
                    data-hit={i}
                    role="option"
                    tabIndex={-1}
                    aria-selected={i === active}
                    onClick={() => go(h)}
                    onPointerMove={() => i !== active && setAt(i)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm",
                      i === active && "bg-muted",
                    )}
                  >
                    {Icon ? (
                      <Icon
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground",
                          i === active && "text-primary",
                        )}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="min-w-0 truncate font-medium">
                      {h.title}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {h.detail}
                    </span>
                    {i === active ? (
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                </div>
              );
            })}
            {!hits.length ? (
              <p className="px-3 py-10 text-center text-sm text-muted-foreground">
                {searching
                  ? "Searching…"
                  : `Nothing matches “${term}”. Try a number, a company or a model.`}
              </p>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
