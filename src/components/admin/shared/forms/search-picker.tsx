// src/components/admin/shared/forms/search-picker.tsx
// Type to search and pick one record (a customer, supplier, invoice…), and the row that shows
// what was picked.
"use client";

import { Loader2, type LucideIcon, Search } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { input } from "../styles";

/**
 * Type to search, then pick one. With nothing typed it lists the most recent. `search` must
 * be a stable function (a server action or one defined outside the component).
 */
export function SearchPicker<T extends { id: string }>({
  search,
  title,
  detail,
  onPick,
  placeholder,
  recent,
  footer,
  autoFocus,
  invalid,
  initials,
  onLeave,
}: {
  search: (q: string) => Promise<T[]>;
  title: (hit: T) => string;
  detail?: (hit: T) => string;
  onPick: (hit: T) => void;
  placeholder: string;
  /** Heading over the list when nothing's typed, e.g. "Recent suppliers". */
  recent: string;
  footer?: ReactNode;
  autoFocus?: boolean;
  invalid?: boolean;
  /** Each result starts with a round tile with the first letter of its title. */
  initials?: boolean;
  /** Closed without picking. */
  onLeave?: () => void;
}) {
  const uid = useId();
  const [term, setTerm] = useState("");
  const [hits, setHits] = useState<T[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const latest = useRef(0);
  const typed = term.trim();
  const leave = useEffectEvent(() => {
    setOpen(false);
    onLeave?.();
  });

  useEffect(() => {
    latest.current++;
    if (typed.length === 1 || !open) {
      setHits([]);
      setLoading(false);
      return;
    }
    const run = latest.current;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        const found = await search(typed).catch(() => []);
        if (latest.current !== run) return; // a newer search is on its way
        setHits(found);
        setActive(0);
        setLoading(false);
      },
      typed ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [typed, open, search]);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) leave();
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const pick = (hit: T) => {
    setTerm("");
    setOpen(false);
    onPick(hit);
  };
  const listId = `${uid}-list`;
  const showList = open && typed.length !== 1;
  return (
    <div ref={boxRef} className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={placeholder}
        aria-invalid={invalid}
        placeholder={placeholder}
        value={term}
        // biome-ignore lint/a11y/noAutofocus: only when opened on purpose by "Change"
        autoFocus={autoFocus}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.max(0, Math.min(a + 1, hits.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (hits[active]) pick(hits[active]);
          } else if (e.key === "Escape" && showList) {
            // Closes the list, not the dialog around it
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            onLeave?.();
          } else if (e.key === "Tab") setOpen(false);
        }}
        className={cn(input, "pl-9")}
      />
      {loading ? (
        <Loader2
          className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      ) : null}
      {showList ? (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border bg-background shadow-xl"
        >
          <div className="max-h-72 overflow-y-auto p-1">
            {!typed && hits.length ? (
              <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {recent}
              </p>
            ) : null}
            {hits.length ? (
              hits.map((h, i) => {
                const sub = detail?.(h);
                return (
                  <button
                    key={h.id}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(h)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                      i === active && "bg-primary/[0.06]",
                    )}
                  >
                    {initials ? (
                      <span
                        aria-hidden="true"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
                      >
                        {title(h).charAt(0).toUpperCase()}
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {title(h)}
                      </span>
                      {sub ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {sub}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                {loading
                  ? "Searching…"
                  : typed
                    ? `Nothing matches “${typed}”.`
                    : "Nothing here yet."}
              </p>
            )}
          </div>
          {footer ? (
            <p className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {footer}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** What was picked, with a link to its page and a Change button. */
export function PickedRow({
  icon: Icon,
  href,
  label,
  note,
  onChange,
  onClear,
}: {
  icon: LucideIcon;
  href: string;
  label: string;
  note?: string;
  /** Left out when it can't be changed any more. */
  onChange?: () => void;
  onClear?: () => void;
}) {
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
      <span className="flex max-w-full min-w-0 items-center gap-3">
        <Icon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 truncate font-medium text-primary hover:underline"
        >
          {label}
        </a>
      </span>
      {note ? (
        <span className="text-xs text-muted-foreground">{note}</span>
      ) : null}
      {onChange ? (
        <span className="ml-auto flex gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={onChange}
            className="text-primary hover:underline"
          >
            Change
          </button>
          {onClear ? (
            <button
              type="button"
              onClick={onClear}
              className="text-muted-foreground hover:text-foreground hover:underline"
            >
              Clear
            </button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
