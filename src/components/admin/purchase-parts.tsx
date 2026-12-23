// src/components/admin/purchase-parts.tsx
// Pieces shared by the supplier, purchase, supplier payment and expense forms: a card
// section, an amount box, a search-and-pick box, and the save bar.
"use client";

import { Check, Loader2, type LucideIcon, Search, Trash2 } from "lucide-react";
import {
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { DeleteDialog } from "./content-form-parts";
import { btn, card, cardHeader, input, primary } from "./styles";

export function FormSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    // Not overflow-hidden: the pick lists hang over the edge of the card
    <section className={card}>
      <div className={cn(cardHeader, "flex-wrap rounded-t-2xl")}>
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** A money box that takes decimals as you type ("1,250.5"). */
export function AmountInput({
  value,
  onChange,
  decimals = 2,
  negative = false,
  max = 999_999_999,
  className,
  ...rest
}: {
  value: number;
  onChange: (n: number) => void;
  /** 0 for whole taka, 4 for exchange rates. */
  decimals?: number;
  negative?: boolean;
  max?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "max">) {
  const show = (n: number) =>
    n ? n.toLocaleString("en-US", { maximumFractionDigits: decimals }) : "";
  const [text, setText] = useState(show(value));
  const [seen, setSeen] = useState(value);
  // Follow outside changes without fighting the typing
  if (value !== seen) {
    setSeen(value);
    setText(show(value));
  }
  return (
    <input
      inputMode={negative ? "text" : decimals ? "decimal" : "numeric"}
      autoComplete="off"
      placeholder="0"
      {...rest}
      value={text}
      onChange={(e) => {
        const t = e.target.value
          .replace(decimals ? /[^\d.,-]/g : /[^\d,-]/g, "")
          .replace(negative ? /(?!^)-/g : /-/g, "")
          .replace(/(\..*)\./g, "$1");
        const factor = 10 ** decimals;
        const typed = Number.parseFloat(t.replace(/,/g, "")) || 0;
        const n = Math.max(
          negative ? -max : 0,
          Math.min(max, Math.round(typed * factor) / factor),
        );
        setText(t);
        setSeen(n);
        onChange(n);
      }}
      onBlur={() => setText(show(seen))}
      className={cn(input, "text-right tabular-nums", className)}
    />
  );
}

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
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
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
                      "block w-full rounded-lg px-2.5 py-2 text-left text-sm",
                      i === active && "bg-primary/[0.06]",
                    )}
                  >
                    <span className="block truncate font-medium">
                      {title(h)}
                    </span>
                    {sub ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {sub}
                      </span>
                    ) : null}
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
}: {
  icon: LucideIcon;
  href: string;
  label: string;
  note?: string;
  /** Left out when it can't be changed any more. */
  onChange?: () => void;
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
        <button
          type="button"
          onClick={onChange}
          className="ml-auto text-xs font-medium text-primary hover:underline"
        >
          Change
        </button>
      ) : null}
    </div>
  );
}

/** Sticks to the bottom of a form: the total, unsaved changes or the error, and Save. */
export function SaveBar({
  children,
  error,
  pending,
  dirty,
  disabled,
  label,
}: {
  children: ReactNode;
  error?: string;
  pending: boolean;
  dirty: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="sticky bottom-4 z-20">
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur sm:px-5",
          dirty && "border-amber-500/40",
        )}
      >
        <div className="mr-auto min-w-0 text-sm">
          {error && !pending ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : (
            <p className="text-muted-foreground">
              {children}
              {dirty ? " · unsaved changes" : ""}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={pending || disabled}
          className={primary}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="size-4" aria-hidden="true" />
          )}
          {pending ? "Saving…" : label}
        </button>
      </div>
    </div>
  );
}

/** Admins: a delete button with its confirmation. `onDelete` redirects when it worked. */
export function DeleteRecord({
  title,
  onDelete,
  children,
}: {
  /** "Delete supplier" */
  title: string;
  onDelete: () => Promise<{ error?: string }>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          btn,
          "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
        )}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete
      </button>
      {open ? (
        <DeleteDialog
          title={title}
          onClose={() => setOpen(false)}
          onDelete={onDelete}
        >
          <div className="text-sm">{children}</div>
        </DeleteDialog>
      ) : null}
    </>
  );
}
