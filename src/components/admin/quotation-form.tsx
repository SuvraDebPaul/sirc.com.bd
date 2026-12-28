// src/components/admin/quotation-form.tsx
// The quotation editor: who it's for, the priced lines (catalogue products or custom lines),
// discount / delivery / VAT / AIT with live totals, notes, terms and who signs it. Saves through saveQuotation,
// which recalculates everything on the server.
"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  PackageSearch,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { saveInvoice } from "@/lib/admin/invoice-actions";
import type { PaymentTerm } from "@/lib/admin/labels";
import {
  productForQuote,
  type QuotationSaveState,
  saveQuotation,
  searchCustomersForQuote,
  searchProductsForQuote,
} from "@/lib/admin/quotation-actions";
import { formatPrice } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import { dueDateFor } from "@/lib/invoices/terms";
import { contactLabel, type QuoteContact } from "@/lib/quotations/contacts";
import { formatDay } from "@/lib/quotations/dates";
import {
  type InvoiceFields,
  isNewPrice,
  keepsDetails,
  MAX_QUOTE_LINES,
  newDetails,
  type QuotationFormValues,
  type QuotationLineInput,
  type QuoteCustomerHit,
  type QuoteProductHit,
  type QuoteSigner,
} from "@/lib/quotations/form";
import { DEFAULT_ORIGIN, missingOrigin } from "@/lib/quotations/text";
import {
  formatPercent,
  quotationTotals,
  takaInWords,
} from "@/lib/quotations/totals";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { AttentionInput, ContactPicker } from "./contact-fields";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { lineAction } from "./list-line";
import { FormSection } from "./purchase-parts";
import { area, btn, input } from "./styles";
import { TermSelect } from "./term-select";
import { Thumb } from "./thumb";

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Math.random());

const blankLine = (): QuotationLineInput => ({
  key: newKey(),
  productId: null,
  name: "",
  imageUrl: "",
  highlights: "",
  inTheBox: "",
  model: "",
  brand: "",
  origin: "",
  details: "",
  unit: "",
  quantity: 1,
  unitPrice: 0,
  taxable: true,
  listPrice: null,
  stored: null,
});

const unitSuggestions = [
  "pcs",
  "set",
  "nos",
  "pair",
  "lot",
  "unit",
  "meter",
  "job",
];

/** Non-empty lines in a text box. */
const lineCount = (text: string) =>
  text.split(/\r?\n/).filter((l) => l.trim()).length;

/** Whole, non-negative numbers from a text box ("1,50,000" → 150000). */
const toInt = (v: string) => {
  const n = Number.parseInt(v.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

/* ------------------------------------------------------ customer picker */

export function CustomerPicker({
  picked,
  onPick,
  onClear,
  footer = "New customer? Type their details below. Saving adds them, matched by mobile number.",
}: {
  picked: { id: string; label: string } | null;
  onPick: (c: QuoteCustomerHit) => void;
  onClear: () => void;
  /** The line under the results. */
  footer?: string;
}) {
  const uid = useId();
  const [term, setTerm] = useState("");
  const [hits, setHits] = useState<QuoteCustomerHit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const latest = useRef("");

  useEffect(() => {
    const q = term.trim();
    latest.current = q;
    if (q.length === 1 || !open) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(
      async () => {
        const found = await searchCustomersForQuote(q);
        if (latest.current !== q) return;
        setHits(found);
        setActive(0);
        setLoading(false);
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [term, open]);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const pick = (c: QuoteCustomerHit) => {
    onPick(c);
    setTerm("");
    setOpen(false);
  };

  if (picked && !open)
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
        <UserRound
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <a
          href={`/admin/customers/${picked.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 truncate font-medium text-primary hover:underline"
        >
          {picked.label}
        </a>
        <span className="text-xs text-muted-foreground">Customer on file</span>
        <span className="ml-auto flex gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-primary hover:underline"
          >
            Change
          </button>
          <button
            type="button"
            onClick={onClear}
            className="text-muted-foreground hover:text-foreground hover:underline"
          >
            Clear
          </button>
        </span>
      </div>
    );

  const typed = term.trim();
  const listId = `${uid}-customers`;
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
        aria-label="Select a customer"
        placeholder="Select a customer: company, name, mobile, email or BIN"
        value={term}
        // biome-ignore lint/a11y/noAutofocus: opened on purpose by "Change"
        autoFocus={Boolean(picked)}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (hits[active]) pick(hits[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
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
          <div className="max-h-80 overflow-y-auto p-1">
            {!typed && hits.length ? (
              <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Recent customers
              </p>
            ) : null}
            {hits.length ? (
              hits.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(c)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                    i === active && "bg-primary/[0.06]",
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {c.label.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {c.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[c.company ? c.name : null, c.phone, c.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              ))
            ) : loading ? (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                Searching…
              </p>
            ) : typed ? (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">
                No customer matches “{typed}”.
              </p>
            ) : null}
          </div>
          <p className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            {footer}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Catalogue matches for what's typed; with nothing typed, the products quoted recently. */
function useProductHits(term: string, enabled: boolean) {
  const [hits, setHits] = useState<QuoteProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const latest = useRef("");
  useEffect(() => {
    const q = term.trim();
    latest.current = q;
    // One letter is too little to search
    if (q.length === 1 || !enabled) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const found = await searchProductsForQuote(q);
          if (latest.current !== q) return; // a newer search is on its way
          setHits(found);
        } catch {
          if (latest.current === q) setHits([]);
        }
        if (latest.current === q) setLoading(false);
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [term, enabled]);
  return { hits, loading };
}

function ProductResults({
  id,
  hits,
  loading,
  typed,
  active,
  setActive,
  onPick,
}: {
  id: string;
  hits: QuoteProductHit[];
  loading: boolean;
  typed: string;
  active: number;
  setActive: (i: number) => void;
  onPick: (p: QuoteProductHit) => void;
}) {
  return (
    <div
      id={id}
      role="listbox"
      className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-96 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl"
    >
      {!typed && hits.length ? (
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Recently quoted
        </p>
      ) : null}
      {hits.length ? (
        hits.map((h, i) => (
          <button
            key={h.id}
            type="button"
            role="option"
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            // Keep focus in the name box so the list doesn't close before the click lands
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(h)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
              i === active && "bg-primary/[0.06]",
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-white">
              {h.imageUrl ? (
                <Thumb
                  src={h.imageUrl}
                  width={80}
                  className="size-full object-contain"
                />
              ) : (
                <PackageSearch
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{h.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {caps(
                  [h.brand, h.model, h.sku && `SKU ${h.sku}`]
                    .filter(Boolean)
                    .join(" · "),
                ) || " "}
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
              {h.price ? `Rate ${formatPrice(h.price)}` : "On request"}
            </span>
          </button>
        ))
      ) : loading ? (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</p>
      ) : (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">
          No product matches. Keep typing to use it as a custom line.
        </p>
      )}
    </div>
  );
}

/**
 * The line's item name, Zoho style: type to search the catalogue and pick a product (its
 * picture, highlights, what it includes, model, brand, origin and price fill in), or just type
 * a name for something not in the catalogue.
 */
export function LineNameInput({
  index,
  value,
  linked,
  onText,
  onPick,
}: {
  index: number;
  value: string;
  /** Already a catalogue product: don't pop the list up just for clicking in. */
  linked: boolean;
  onText: (name: string) => void;
  onPick: (p: QuoteProductHit) => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState(linked ? null : value);
  const [active, setActive] = useState(0);
  const term = searchText ?? "";
  const { hits, loading } = useProductHits(term, open);
  const typed = term.trim();
  const showList =
    open && (typed.length >= 2 || (!typed && (hits.length > 0 || loading)));
  const listId = `${uid}-products`;
  const pick = (p: QuoteProductHit) => {
    onPick(p);
    setSearchText(null);
    setOpen(false);
  };
  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={`Line ${index + 1} item: type to search the catalogue`}
        value={value}
        maxLength={200}
        autoComplete="off"
        placeholder="Type or click to select a product, or type any item name"
        onChange={(e) => {
          onText(e.target.value);
          setSearchText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          if (!linked) {
            setSearchText(value);
            setOpen(true);
          }
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(Math.min(active + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive(Math.max(active - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (hits[active]) pick(hits[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cn(input, "pr-9 font-medium")}
      />
      {loading && open ? (
        <Loader2
          className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      ) : (
        <Search
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      {showList ? (
        <ProductResults
          id={listId}
          hits={hits}
          loading={loading}
          typed={typed}
          active={active}
          setActive={setActive}
          onPick={pick}
        />
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------- choice input */

/** A text box with a drop-down of ready-made choices (from Settings); any text is allowed. */
function ChoiceInput({
  id,
  label,
  value,
  choices,
  maxLength,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  choices: string[];
  maxLength: number;
  error?: string;
  onChange: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <Field
      id={id}
      label={label}
      error={error}
      hint={
        choices.length
          ? "Pick from the list or type your own. Empty hides it."
          : "Empty hides it. Add ready-made choices in Settings."
      }
    >
      <div ref={boxRef} className="relative">
        <input
          id={id}
          value={value}
          maxLength={maxLength}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && choices.length) {
              e.preventDefault();
              setOpen(true);
            } else if (e.key === "Escape") setOpen(false);
          }}
          aria-invalid={Boolean(error)}
          className={cn(input, choices.length && "pr-10")}
        />
        {choices.length ? (
          <button
            type="button"
            aria-label={`Show ${label.toLowerCase()} choices`}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        ) : null}
        {open ? (
          <div className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl">
            {choices.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  onChange(c);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-primary/[0.06]",
                  c === value && "font-medium text-primary",
                )}
              >
                <Check
                  className={cn(
                    "size-3.5 shrink-0",
                    c !== value && "invisible",
                  )}
                  aria-hidden="true"
                />
                {c}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </Field>
  );
}

/* -------------------------------------------------------------- percent */

/** A percentage box that accepts decimals as you type ("7.", "7.5"). */
function PercentInput({
  id,
  value,
  onChange,
  className,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  className?: string;
}) {
  const [text, setText] = useState(value ? formatPercent(value) : "");
  const [seen, setSeen] = useState(value);
  // Follow outside changes (e.g. a reset) without fighting the typing
  if (value !== seen) {
    setSeen(value);
    if (Number.parseFloat(text || "0") !== value)
      setText(value ? formatPercent(value) : "");
  }
  return (
    <input
      id={id}
      inputMode="decimal"
      value={text}
      placeholder="0"
      onChange={(e) => {
        const t = e.target.value
          .replace(/[^\d.]/g, "")
          .replace(/(\..*)\./g, "$1");
        setText(t);
        const n = Math.min(50, Number.parseFloat(t) || 0);
        setSeen(n);
        onChange(Math.round(n * 100) / 100);
      }}
      className={cn(input, "text-right tabular-nums", className)}
    />
  );
}

/* ----------------------------------------------------------------- form */

/** Invoice#, order number, date, terms and due date. */
function InvoiceHeader({
  inv,
  terms,
  number,
  errors,
  id,
  onChange,
}: {
  inv: InvoiceFields;
  terms: PaymentTerm[];
  number: string | null;
  errors: Record<string, string>;
  id: (n: string) => string;
  onChange: (patch: Partial<InvoiceFields>) => void;
}) {
  return (
    <>
      <GivenField label="Invoice number" value={number ?? "Given when saved"} />
      <div className="sm:col-span-2">
        <Field
          id={id("orderNumber")}
          label="Order number"
          error={errors.orderNumber}
          hint="Our quotation number or the customer's PO. Empty hides it."
        >
          <input
            id={id("orderNumber")}
            value={inv.orderNumber}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => onChange({ orderNumber: e.target.value })}
            className={input}
          />
        </Field>
      </div>
      <Field
        id={id("invoiceDate")}
        label="Invoice date"
        error={errors.invoiceDate}
      >
        <input
          id={id("invoiceDate")}
          type="date"
          value={inv.invoiceDate}
          onChange={(e) => onChange({ invoiceDate: e.target.value })}
          aria-invalid={Boolean(errors.invoiceDate)}
          className={input}
        />
      </Field>
      <Field id={id("termDays")} label="Terms" error={errors.termDays}>
        <TermSelect
          id={id("termDays")}
          terms={terms}
          value={inv.termDays}
          onChange={(termDays) => onChange({ termDays })}
          invalid={Boolean(errors.termDays)}
        />
      </Field>
      <Field
        id={id("dueDate")}
        label="Due date"
        error={errors.dueDate}
        hint={
          inv.dueDate ? `Payment due ${formatDay(inv.dueDate)}.` : undefined
        }
      >
        <input
          id={id("dueDate")}
          type="date"
          value={inv.dueDate}
          min={inv.invoiceDate}
          onChange={(e) => onChange({ dueDate: e.target.value })}
          aria-invalid={Boolean(errors.dueDate)}
          className={input}
        />
      </Field>
    </>
  );
}

export function QuotationForm({
  initial,
  signers,
}: {
  initial: QuotationFormValues;
  signers: QuoteSigner[];
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [adjustText, setAdjustText] = useState(
    initial.adjustment ? String(initial.adjustment) : "",
  );
  const [state, action, pending] = useActionState<QuotationSaveState, FormData>(
    initial.invoice ? saveInvoice : saveQuotation,
    {},
  );
  const inv = v.invoice;
  const word = inv ? "invoice" : "quotation";
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  // A failed save leaves the changes unsaved
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.error) setDirty(true);
  }

  const set = <K extends keyof QuotationFormValues>(
    key: K,
    value: QuotationFormValues[K],
  ) => {
    setV((prev) => ({
      ...prev,
      [key]: value,
      // A different number may belong to someone else: saving links by mobile
      ...(key === "phone" ? { customer: null } : {}),
    }));
    setDirty(true);
  };
  const setMany = (patch: Partial<QuotationFormValues>) => {
    setV((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  /** Invoice date or terms changed: the due date follows. */
  const setInvoice = (patch: Partial<InvoiceFields>) => {
    setV((prev) => {
      if (!prev.invoice) return prev;
      const next = { ...prev.invoice, ...patch };
      if (("invoiceDate" in patch || "termDays" in patch) && next.invoiceDate)
        next.dueDate = dueDateFor(next.invoiceDate, next.termDays);
      return { ...prev, invoice: next };
    });
    setDirty(true);
  };
  const setLine = (key: string, patch: Partial<QuotationLineInput>) =>
    set(
      "lines",
      v.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  const moveLine = (index: number, by: -1 | 1) => {
    const lines = [...v.lines];
    const [line] = lines.splice(index, 1);
    lines.splice(index + by, 0, line);
    set("lines", lines);
  };
  /** Puts a catalogue product on a line; quantity, unit, VAT tick and other details stay. */
  const pickProduct = (key: string, p: QuoteProductHit) =>
    set(
      "lines",
      v.lines.map((l) =>
        l.key === key
          ? {
              ...l,
              productId: p.id,
              name: p.name,
              imageUrl: p.imageUrl,
              highlights: p.highlights,
              inTheBox: p.inTheBox,
              model: p.model,
              brand: p.brand,
              origin: p.origin,
              unit: l.unit || "pcs",
              unitPrice: p.price ?? 0,
              listPrice: p.price,
              stored: { model: p.model, origin: p.origin },
              keepDetails: undefined,
              keepPrice: undefined,
            }
          : l,
      ),
    );
  /** Fills the product details again (after the product was edited, or on older lines). */
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const refillFromProduct = async (l: QuotationLineInput) => {
    if (!l.productId) return;
    setRefreshing(l.key);
    try {
      const p = await productForQuote(l.productId);
      if (p)
        setLine(l.key, {
          imageUrl: p.imageUrl,
          highlights: p.highlights,
          inTheBox: p.inTheBox,
          model: p.model,
          brand: p.brand,
          origin: p.origin,
          listPrice: p.price,
          stored: { model: p.model, origin: p.origin },
        });
    } finally {
      setRefreshing(null);
    }
  };

  /** Addresses the document to this person at the customer. */
  const addressTo = (c: QuoteContact, contacts: QuoteContact[]) =>
    setMany({
      contacts,
      name: c.name,
      // Without a mobile of their own, the customer's main number
      phone: c.phone || (contacts[0]?.phone ?? ""),
      email: c.email,
      // Follows the contact, unless it was typed by hand or left empty on purpose
      ...(v.contacts.some((x) => contactLabel(x) === v.attention)
        ? { attention: contactLabel(c) }
        : {}),
    });
  const attentionOptions =
    v.company || v.contacts.length > 1
      ? [...new Set(v.contacts.map(contactLabel))]
      : [];

  const totals = quotationTotals(v.lines, {
    discount: v.discount,
    discountPercent: v.discountPercent,
    deliveryFee: v.deliveryFee,
    vatPercent: v.vatPercent,
    aitPercent: v.aitPercent,
    adjustment: v.adjustment,
  });
  const noOrigin = missingOrigin(v.lines).length;
  const someUntaxed = v.lines.some((l) => !l.taxable);
  const full = v.lines.length >= MAX_QUOTE_LINES;
  const title = inv ? "Invoice total" : "Quotation total";
  const who = v.company || v.name;
  const minus = (n: number) =>
    `${n < 0 ? "−\u202f" : ""}${formatPrice(Math.abs(n))}`;
  const editingSent = v.status === "SENT" || v.status === "PARTIALLY_PAID";

  const text = (
    name:
      | "name"
      | "company"
      | "phone"
      | "email"
      | "reference"
      | "subject"
      | "adjustmentLabel"
      | "deliveryTime"
      | "warranty"
      | "paymentTerms",
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {},
  ) => {
    const { hint, ...rest } = props;
    return (
      <Field id={id(name)} label={label} error={errors[name]} hint={hint}>
        <input
          id={id(name)}
          value={v[name]}
          onChange={(e) => set(name, e.target.value)}
          aria-invalid={Boolean(errors[name])}
          className={input}
          {...rest}
        />
      </Field>
    );
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const shared = {
          id: v.id,
          customerId: v.customer?.id ?? null,
          name: v.name,
          company: v.company,
          phone: v.phone,
          email: v.email,
          address: v.address,
          attention: v.attention,
          subject: v.subject,
          lines: v.lines.map((l) => ({
            productId: l.productId,
            name: l.name,
            imageUrl: l.imageUrl,
            highlights: l.highlights,
            inTheBox: l.inTheBox,
            model: l.model,
            brand: l.brand,
            origin: l.origin,
            details: l.details,
            unit: l.unit,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            taxable: l.taxable,
            keepDetails: keepsDetails(l),
            keepPrice: isNewPrice(l) && l.keepPrice === true,
          })),
          discount: v.discount,
          discountPercent: v.discountPercent,
          deliveryFee: v.deliveryFee,
          adjustment: v.adjustment,
          adjustmentLabel: v.adjustmentLabel,
          vatPercent: v.vatPercent,
          aitPercent: v.aitPercent,
          notes: v.notes,
          terms: v.terms,
          signedById: v.signedById,
        };
        const payload = inv
          ? {
              ...shared,
              invoiceDate: inv.invoiceDate,
              termDays: inv.termDays,
              dueDate: inv.dueDate,
              orderNumber: inv.orderNumber,
              quotationId: inv.quotationId,
              orderId: inv.orderId,
            }
          : {
              ...shared,
              quoteRequestId: v.quoteRequestId,
              repairIds: v.repairs?.map((r) => r.id) ?? [],
              reference: v.reference,
              quoteDate: v.quoteDate,
              validUntil: v.validUntil,
              deliveryTime: v.deliveryTime,
              warranty: v.warranty,
              paymentTerms: v.paymentTerms,
            };
        const data = new FormData();
        data.set("payload", JSON.stringify(payload));
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label={title}
        figure={formatPrice(totals.total)}
        note={totals.total > 0 ? takaInWords(totals.total) : null}
        rows={[
          who && { label: "For", value: who },
          {
            label: "Items",
            value: v.lines.filter((l) => l.name.trim()).length,
          },
          { label: "Subtotal", value: formatPrice(totals.subtotal) },
          totals.discount && {
            label: `Discount${v.discountPercent ? ` ${formatPercent(v.discountPercent)}%` : ""}`,
            value: minus(-totals.discount),
          },
          {
            label: "Delivery",
            value: totals.deliveryFee
              ? formatPrice(totals.deliveryFee)
              : "Free",
          },
          v.vatPercent > 0 && {
            label: `VAT ${formatPercent(v.vatPercent)}%`,
            value: formatPrice(totals.vatAmount),
          },
          v.aitPercent > 0 && {
            label: `AIT ${formatPercent(v.aitPercent)}%`,
            value: formatPrice(totals.aitAmount),
          },
          totals.adjustment && {
            label: v.adjustmentLabel || "Adjustment",
            value: minus(totals.adjustment),
          },
          inv?.amountPaid && {
            label: "Already paid",
            value: minus(-inv.amountPaid),
          },
          inv?.amountPaid && {
            label: "Left to pay",
            value: minus(totals.total - inv.amountPaid),
            strong: true,
          },
        ]}
        extra={
          noOrigin || (someUntaxed && (v.vatPercent || v.aitPercent)) ? (
            <>
              {someUntaxed && (v.vatPercent || v.aitPercent) ? (
                <p>
                  VAT/AIT worked out on {formatPrice(totals.taxBase)} (ticked
                  items only).
                </p>
              ) : null}
              {noOrigin ? (
                <p className="font-medium text-amber-200">
                  {noOrigin} item{noOrigin === 1 ? " has" : "s have"} no country
                  of origin.
                </p>
              ) : null}
            </>
          ) : null
        }
        save={{ label: v.id ? "Save changes" : `Save ${word}` }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        {editingSent ? (
          <p className="rounded-[1.125rem] border border-amber-500/30 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
            This {word} has already been sent. Saving changes it for the
            customer too: their link and PDF will show the new version.
          </p>
        ) : null}

        <FormSection
          title="Customer"
          description={
            v.requestRef
              ? `Answering lead ${v.requestRef}.`
              : v.customer
                ? `Saved under ${v.customer.label}. For another customer, use Change or Clear.`
                : "Pick a customer, or type a new one: they're matched by mobile number."
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <CustomerPicker
                picked={v.customer}
                onPick={(c) =>
                  setMany({
                    customer: { id: c.id, label: c.label },
                    company: c.company,
                    name: c.name,
                    phone: c.phone,
                    email: c.email,
                    address: c.address,
                    contacts: c.contacts,
                    attention:
                      c.company && c.contacts[0]
                        ? contactLabel(c.contacts[0])
                        : "",
                    ...(v.invoice
                      ? {
                          invoice: {
                            ...v.invoice,
                            termDays: c.paymentTermDays,
                            dueDate: dueDateFor(
                              v.invoice.invoiceDate,
                              c.paymentTermDays,
                            ),
                          },
                        }
                      : {}),
                  })
                }
                onClear={() =>
                  setMany({
                    customer: null,
                    company: "",
                    name: "",
                    phone: "",
                    email: "",
                    address: "",
                    attention: "",
                    contacts: [],
                  })
                }
              />
            </div>
            {v.customer ? (
              <div className="sm:col-span-2">
                <ContactPicker
                  customerId={v.customer.id}
                  contacts={v.contacts}
                  name={v.name}
                  phone={v.phone}
                  email={v.email}
                  word={word}
                  onPick={(c) => addressTo(c, v.contacts)}
                  onAdded={(c) => addressTo(c, [...v.contacts, c])}
                />
              </div>
            ) : null}
            {text("company", "Company", {
              maxLength: 120,
              autoComplete: "off",
              hint: "Leave empty for a private customer.",
            })}
            {text("name", "Contact name", {
              maxLength: 80,
              autoComplete: "off",
            })}
            {text("phone", "Mobile number", {
              type: "tel",
              autoComplete: "off",
              placeholder: "01712-345678",
            })}
            {text("email", "Email", {
              type: "email",
              maxLength: 120,
              autoComplete: "off",
              hint: `Needed to email the ${word}.`,
            })}
            <div className="sm:col-span-2">
              <Field
                id={id("address")}
                label="Address"
                error={errors.address}
                hint="One line per row, as it should print."
              >
                <textarea
                  id={id("address")}
                  rows={3}
                  maxLength={300}
                  value={v.address}
                  onChange={(e) => set("address", e.target.value)}
                  className={area}
                />
              </Field>
            </div>
            {/* Invoices don't print these two */}
            {inv ? null : (
              <Field
                id={id("attention")}
                label="Kind attention"
                error={errors.attention}
                hint={
                  attentionOptions.length
                    ? "Pick from the list, or type any name. Empty hides it."
                    : "Printed above the items. Empty hides it."
                }
              >
                <AttentionInput
                  id={id("attention")}
                  value={v.attention}
                  options={attentionOptions}
                  invalid={Boolean(errors.attention)}
                  onChange={(attention) => set("attention", attention)}
                />
              </Field>
            )}
          </div>
        </FormSection>

        <FormSection title={inv ? "Invoice details" : "Quotation details"}>
          <div className="grid gap-4 sm:grid-cols-3">
            {inv ? (
              <InvoiceHeader
                terms={v.choices.terms}
                inv={inv}
                number={v.number}
                errors={errors}
                id={id}
                onChange={setInvoice}
              />
            ) : (
              <>
                <Field
                  id={id("quoteDate")}
                  label="Quotation date"
                  error={errors.quoteDate}
                >
                  <input
                    id={id("quoteDate")}
                    type="date"
                    value={v.quoteDate}
                    onChange={(e) => set("quoteDate", e.target.value)}
                    aria-invalid={Boolean(errors.quoteDate)}
                    className={input}
                  />
                </Field>
                <Field
                  id={id("validUntil")}
                  label="Valid until"
                  error={errors.validUntil}
                  hint={
                    v.validUntil
                      ? `Prices hold until ${formatDay(v.validUntil)}.`
                      : undefined
                  }
                >
                  <input
                    id={id("validUntil")}
                    type="date"
                    value={v.validUntil}
                    min={v.quoteDate}
                    onChange={(e) => set("validUntil", e.target.value)}
                    aria-invalid={Boolean(errors.validUntil)}
                    className={input}
                  />
                </Field>
                <GivenField
                  label="Quotation number"
                  value={v.number ?? "Given when saved"}
                />
                <div className="sm:col-span-3">
                  {text("reference", "Customer reference", {
                    maxLength: 80,
                    autoComplete: "off",
                    list: v.requestRef ? id("reference-list") : undefined,
                    placeholder: v.requestRef
                      ? `e.g. their enquiry, tender or PO number (empty shows ${v.requestRef})`
                      : "e.g. their enquiry, tender or PO number",
                    hint: v.requestRef
                      ? `Printed as “Customer Reference”. Pick the lead number ${v.requestRef}, or type the customer's own number. Empty prints the lead number.`
                      : "Printed as “Customer Reference”. Empty hides it.",
                  })}
                  {v.requestRef ? (
                    <datalist id={id("reference-list")}>
                      <option value={v.requestRef} />
                    </datalist>
                  ) : null}
                </div>
              </>
            )}
            <div className="sm:col-span-3">
              <Field
                id={id("signedBy")}
                label="Salesperson"
                hint={`Signs the ${word}: name, designation and contact number come from their staff account.`}
              >
                <select
                  id={id("signedBy")}
                  value={v.signedById ?? ""}
                  onChange={(e) => set("signedById", e.target.value || null)}
                  className={input}
                >
                  {signers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.designation ? `${p.name} (${p.designation})` : p.name}
                    </option>
                  ))}
                  <option value="">No name (“Sales team”)</option>
                </select>
              </Field>
            </div>
            {inv ? null : (
              <div className="sm:col-span-3">
                {text("subject", "Subject", {
                  maxLength: 200,
                  autoComplete: "off",
                  placeholder:
                    "e.g. Quotation for geotechnical lab instruments repair & calibration",
                  hint: "Empty hides it.",
                })}
              </div>
            )}
          </div>
        </FormSection>

        <FormSection
          title="Items"
          description="Type to search the catalogue: picking a product fills in its picture, details and price. Everything stays editable."
          actions={
            <button
              type="button"
              disabled={full}
              onClick={() => set("lines", [...v.lines, blankLine()])}
              className={btn}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add item
            </button>
          }
        >
          <div className="-m-5">
            {errors.lines ? (
              <p
                data-invalid
                role="alert"
                className="border-b border-border/60 px-5 py-3 text-sm text-destructive"
              >
                {errors.lines}
              </p>
            ) : null}

            <ol className="divide-y divide-border/60">
              {v.lines.map((l, i) => {
                const offList =
                  l.listPrice !== null && l.unitPrice !== l.listPrice;
                return (
                  <li key={l.key} className="space-y-3 p-5">
                    <div className="flex items-center gap-1">
                      <h3 className="mr-auto font-heading text-sm font-semibold tabular-nums">
                        Item {i + 1}
                      </h3>
                      {v.lines.length > 1 ? (
                        <>
                          <button
                            type="button"
                            aria-label={`Move item ${i + 1} up`}
                            title="Move up"
                            disabled={i === 0}
                            onClick={() => moveLine(i, -1)}
                            className={cn(lineAction, "disabled:opacity-30")}
                          >
                            <ArrowUp className="size-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move item ${i + 1} down`}
                            title="Move down"
                            disabled={i === v.lines.length - 1}
                            onClick={() => moveLine(i, 1)}
                            className={cn(lineAction, "disabled:opacity-30")}
                          >
                            <ArrowDown className="size-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove item ${i + 1}`}
                            title="Remove"
                            onClick={() =>
                              set(
                                "lines",
                                v.lines.filter((x) => x.key !== l.key),
                              )
                            }
                            className={cn(
                              lineAction,
                              "-mr-2 hover:bg-destructive/5 hover:text-destructive",
                            )}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : null}
                    </div>
                    <div className="flex gap-4 max-sm:flex-col">
                      {l.imageUrl ? (
                        <span className="relative shrink-0 self-start">
                          <span className="grid size-24 place-items-center overflow-hidden rounded-xl border bg-white">
                            <Thumb
                              src={l.imageUrl}
                              width={192}
                              className="size-full object-contain"
                            />
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove the picture from item ${i + 1}`}
                            title={`Leave the picture off the ${word}`}
                            onClick={() => setLine(l.key, { imageUrl: "" })}
                            className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border bg-background text-muted-foreground shadow-xs hover:text-destructive"
                          >
                            <X className="size-3.5" aria-hidden="true" />
                          </button>
                        </span>
                      ) : null}
                      <div className="grid min-w-0 flex-1 gap-3">
                        <LineNameInput
                          index={i}
                          value={l.name}
                          linked={Boolean(l.productId)}
                          onText={(name) => setLine(l.key, { name })}
                          onPick={(p) => pickProduct(l.key, p)}
                        />
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
                          <label className="grid gap-1 text-[13px] text-muted-foreground">
                            Quantity
                            <input
                              inputMode="numeric"
                              value={l.quantity || ""}
                              onChange={(e) =>
                                setLine(l.key, {
                                  quantity: Math.min(
                                    99_999,
                                    toInt(e.target.value),
                                  ),
                                })
                              }
                              className={cn(
                                input,
                                "text-right text-foreground tabular-nums",
                              )}
                            />
                          </label>
                          <label className="grid gap-1 text-[13px] text-muted-foreground">
                            Unit
                            <input
                              value={l.unit}
                              maxLength={12}
                              list={id("unit-list")}
                              placeholder="pcs"
                              onChange={(e) =>
                                setLine(l.key, { unit: e.target.value })
                              }
                              className={cn(input, "text-foreground")}
                            />
                          </label>
                          <label className="grid gap-1 text-[13px] text-muted-foreground">
                            Unit price (৳)
                            <input
                              inputMode="numeric"
                              value={
                                l.unitPrice
                                  ? l.unitPrice.toLocaleString("en-IN")
                                  : ""
                              }
                              placeholder="0"
                              onChange={(e) =>
                                setLine(l.key, {
                                  unitPrice: Math.min(
                                    100_000_000,
                                    toInt(e.target.value),
                                  ),
                                })
                              }
                              className={cn(
                                input,
                                "text-right text-foreground tabular-nums",
                              )}
                            />
                          </label>
                          <div className="grid gap-1 text-right text-[13px] text-muted-foreground">
                            Amount
                            <span className="flex h-10 items-center justify-end text-base font-semibold text-foreground tabular-nums">
                              {formatPrice(l.quantity * l.unitPrice)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
                          <label
                            className="inline-flex items-center gap-2"
                            title="Untick for items that carry no VAT or AIT"
                          >
                            <input
                              type="checkbox"
                              checked={l.taxable}
                              onChange={(e) =>
                                setLine(l.key, { taxable: e.target.checked })
                              }
                              className="size-4 accent-primary"
                            />
                            Counts for VAT and AIT
                          </label>
                          {l.listPrice !== null ? (
                            offList ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setLine(l.key, {
                                    unitPrice: l.listPrice ?? 0,
                                  })
                                }
                                className="font-medium text-primary hover:underline"
                              >
                                Use the catalogue price,{" "}
                                {formatPrice(l.listPrice)}
                              </button>
                            ) : (
                              <span>At the catalogue price</span>
                            )
                          ) : l.productId ? (
                            <span>Price on request in the catalogue</span>
                          ) : null}
                          {isNewPrice(l) ? (
                            <label className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={l.keepPrice === true}
                                onChange={(e) =>
                                  setLine(l.key, {
                                    keepPrice: e.target.checked,
                                  })
                                }
                                className="size-4 accent-primary"
                              />
                              Also show {formatPrice(l.unitPrice)} on the
                              website
                            </label>
                          ) : null}
                        </div>
                        <details className="group rounded-xl border border-border/60 bg-[#faf8f8] text-sm">
                          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium outline-none select-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60">
                            <ChevronRight
                              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                              aria-hidden="true"
                            />
                            <span className="shrink-0">Printed details</span>
                            <span className="ml-auto truncate font-normal text-muted-foreground">
                              {[
                                caps(l.brand),
                                caps(l.model),
                                l.origin,
                                l.highlights &&
                                  plural(lineCount(l.highlights), "highlight"),
                                l.inTheBox &&
                                  `${lineCount(l.inTheBox)} included`,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "Nothing yet"}
                            </span>
                          </summary>
                          <div className="grid gap-3 border-t border-border/60 p-3 sm:grid-cols-2">
                            {l.productId ? (
                              <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-muted-foreground sm:col-span-2">
                                From the catalogue. Changes here are for this{" "}
                                {word}.
                                <button
                                  type="button"
                                  disabled={refreshing === l.key}
                                  onClick={() => refillFromProduct(l)}
                                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
                                >
                                  {refreshing === l.key ? (
                                    <Loader2
                                      className="size-3 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  Fill again from product
                                </button>
                              </p>
                            ) : null}
                            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                              {(
                                [
                                  ["brand", "Brand", 100],
                                  ["model", "Model", 100],
                                  ["origin", "Country of origin", 60],
                                ] as const
                              ).map(([key, name, max]) => (
                                <label
                                  key={key}
                                  className="grid gap-1 text-[13px] text-muted-foreground"
                                >
                                  {name}
                                  <input
                                    id={id(`${key}-${l.key}`)}
                                    value={l[key]}
                                    maxLength={max}
                                    onChange={(e) =>
                                      setLine(l.key, { [key]: e.target.value })
                                    }
                                    className={cn(input, "text-foreground")}
                                  />
                                </label>
                              ))}
                            </div>
                            <label className="grid gap-1 text-[13px] text-muted-foreground">
                              Highlights, one per line
                              <textarea
                                value={l.highlights}
                                maxLength={2000}
                                rows={4}
                                onChange={(e) =>
                                  setLine(l.key, { highlights: e.target.value })
                                }
                                className={cn(area, "text-foreground")}
                              />
                            </label>
                            <label className="grid gap-1 text-[13px] text-muted-foreground">
                              Includes, one per line
                              <textarea
                                value={l.inTheBox}
                                maxLength={1500}
                                rows={4}
                                onChange={(e) =>
                                  setLine(l.key, { inTheBox: e.target.value })
                                }
                                className={cn(area, "text-foreground")}
                              />
                            </label>
                          </div>
                        </details>
                        {newDetails(l).length ? (
                          <label className="flex items-start gap-2 text-[13px]">
                            <input
                              type="checkbox"
                              checked={keepsDetails(l)}
                              onChange={(e) =>
                                setLine(l.key, {
                                  keepDetails: e.target.checked,
                                })
                              }
                              className="mt-0.5 size-4 shrink-0 accent-primary"
                            />
                            <span>
                              Save to the product:{" "}
                              {newDetails(l)
                                .map(
                                  (k) =>
                                    `${k === "model" ? "model" : "country of origin"} ${l[k].trim()}${l.stored?.[k] ? ` (now ${l.stored[k]})` : ""}`,
                                )
                                .join(", ")}
                            </span>
                          </label>
                        ) : null}
                        {missingOrigin([l]).length ? (
                          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-500/30 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                            <span>
                              No country of origin: it will print as{" "}
                              {DEFAULT_ORIGIN} (Bangladesh).
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(
                                  id(`origin-${l.key}`),
                                );
                                const box = el?.closest("details");
                                if (box) box.open = true;
                                el?.focus();
                              }}
                              className="font-semibold underline underline-offset-2"
                            >
                              Enter the country
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setLine(l.key, { origin: DEFAULT_ORIGIN })
                              }
                              className="font-semibold underline underline-offset-2"
                            >
                              {DEFAULT_ORIGIN} is correct
                            </button>
                          </p>
                        ) : null}
                        <textarea
                          aria-label={`Item ${i + 1} other details`}
                          value={l.details}
                          maxLength={1000}
                          rows={Math.min(
                            6,
                            Math.max(1, l.details.split("\n").length),
                          )}
                          placeholder="Other details (optional), e.g. Problem: Error 9 + Calibration + Training"
                          onChange={(e) =>
                            setLine(l.key, { details: e.target.value })
                          }
                          className={area}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="border-t border-border/60 px-5 py-3">
              <button
                type="button"
                disabled={full}
                onClick={() => set("lines", [...v.lines, blankLine()])}
                className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
              >
                Add another item
              </button>
            </div>
            <datalist id={id("unit-list")}>
              {unitSuggestions.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </FormSection>

        <FormSection
          title="Discount, delivery and tax"
          description="The totals follow as you type."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("discount")}
              label={
                v.discountPercent !== null ? "Discount (%)" : "Discount (৳)"
              }
              error={errors.discount ?? errors.discountPercent}
            >
              <div className="flex">
                {v.discountPercent !== null ? (
                  <PercentInput
                    id={id("discount")}
                    value={v.discountPercent}
                    onChange={(n) => set("discountPercent", n)}
                    className="rounded-r-none"
                  />
                ) : (
                  <input
                    id={id("discount")}
                    inputMode="numeric"
                    value={v.discount ? v.discount.toLocaleString("en-IN") : ""}
                    placeholder="0"
                    onChange={(e) => set("discount", toInt(e.target.value))}
                    aria-invalid={Boolean(errors.discount)}
                    className={cn(
                      input,
                      "rounded-r-none text-right tabular-nums",
                    )}
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    set(
                      "discountPercent",
                      v.discountPercent !== null ? null : 0,
                    );
                    set("discount", 0);
                  }}
                  title="Switch between a percentage and an amount"
                  className="h-10 shrink-0 rounded-r-lg border border-l-0 bg-muted/40 px-3 text-sm font-medium hover:bg-muted"
                >
                  {v.discountPercent !== null ? "%" : "৳"}
                </button>
              </div>
            </Field>
            <Field
              id={id("deliveryFee")}
              label="Delivery (৳)"
              error={errors.deliveryFee}
            >
              <input
                id={id("deliveryFee")}
                inputMode="numeric"
                value={
                  v.deliveryFee ? v.deliveryFee.toLocaleString("en-IN") : ""
                }
                placeholder="0 = free"
                onChange={(e) => set("deliveryFee", toInt(e.target.value))}
                className={cn(input, "text-right tabular-nums")}
              />
            </Field>
            <Field
              id={id("vat")}
              label="VAT (%)"
              error={errors.vatPercent}
              hint="Empty or 0 hides the line (prices include VAT)."
            >
              <PercentInput
                id={id("vat")}
                value={v.vatPercent}
                onChange={(n) => set("vatPercent", n)}
              />
            </Field>
            <Field
              id={id("ait")}
              label="AIT (%)"
              error={errors.aitPercent}
              hint="Empty or 0 hides the line."
            >
              <PercentInput
                id={id("ait")}
                value={v.aitPercent}
                onChange={(n) => set("aitPercent", n)}
              />
            </Field>
            {text("adjustmentLabel", "Adjustment label", {
              maxLength: 40,
              autoComplete: "off",
              placeholder: "Adjustment",
              hint: "e.g. Rounding off.",
            })}
            <Field
              id={id("adjustment")}
              label="Adjustment (৳)"
              error={errors.adjustment}
              hint="Plus or minus, e.g. -43 to round down. 0 hides it."
            >
              <input
                id={id("adjustment")}
                inputMode="text"
                value={adjustText}
                placeholder="0"
                onChange={(e) => {
                  const t = e.target.value
                    .replace(/[^\d-]/g, "")
                    .replace(/(?!^)-/g, "");
                  setAdjustText(t);
                  const n = Number.parseInt(t, 10);
                  set(
                    "adjustment",
                    Number.isFinite(n)
                      ? Math.max(-10_000_000, Math.min(10_000_000, n))
                      : 0,
                  );
                }}
                aria-invalid={Boolean(errors.adjustment)}
                className={cn(input, "text-right tabular-nums")}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title={inv ? "Notes and terms" : "Delivery, payment, notes and terms"}
          description={`Printed under the prices. Anything left empty is left off the ${word}.`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {inv ? null : (
              <>
                <ChoiceInput
                  id={id("deliveryTime")}
                  label="Delivery time"
                  value={v.deliveryTime}
                  choices={v.choices.delivery}
                  maxLength={120}
                  error={errors.deliveryTime}
                  onChange={(t) => set("deliveryTime", t)}
                />
                <ChoiceInput
                  id={id("warranty")}
                  label="Warranty"
                  value={v.warranty}
                  choices={v.choices.warranty}
                  maxLength={120}
                  error={errors.warranty}
                  onChange={(t) => set("warranty", t)}
                />
                <ChoiceInput
                  id={id("paymentTerms")}
                  label="Payment"
                  value={v.paymentTerms}
                  choices={v.choices.payment}
                  maxLength={160}
                  error={errors.paymentTerms}
                  onChange={(t) => set("paymentTerms", t)}
                />
              </>
            )}
            <div className="sm:col-span-2">
              <Field
                id={id("notes")}
                label="Notes"
                error={errors.notes}
                hint={
                  inv
                    ? "Printed under the totals, e.g. a thank-you or bank details."
                    : "A short note under the totals, e.g. what the price covers."
                }
              >
                <textarea
                  id={id("notes")}
                  rows={2}
                  maxLength={1500}
                  value={v.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  className={area}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                id={id("terms")}
                label="Terms & conditions"
                error={errors.terms}
                hint="A short line ending with “:” prints as a heading. Starts from the standard terms in Settings."
              >
                <textarea
                  id={id("terms")}
                  rows={8}
                  maxLength={5000}
                  value={v.terms}
                  onChange={(e) => set("terms", e.target.value)}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>
      </FormLayout>
    </form>
  );
}
