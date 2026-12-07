// src/components/admin/product-form.tsx
// Add / edit a product. One form posts everything to saveProduct; lists (specs, documents)
// are edited as rows and sent as JSON.
"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createContext,
  type ReactNode,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { toSlug } from "@/config/site";
import { productStatusName, stockStatusName } from "@/lib/admin/labels";
import {
  deleteProduct,
  duplicateProduct,
  type ProductFormState,
  saveProduct,
} from "@/lib/admin/product-actions";
import type { TaxonomyItem } from "@/lib/admin/taxonomy-actions";
import { cn } from "@/lib/utils";
import { BrandDialog, CategoryDialog } from "./taxonomy-forms";

type Option = { id: string; name: string };

export type ProductFormOptions = {
  categories: (Option & { children: Option[] })[];
  brands: Option[];
};

/** Plain, serialisable copy of the product (built on the server page). */
export type ProductFormValues = {
  id: string;
  name: string;
  slug: string;
  model: string | null;
  sku: string | null;
  summary: string | null;
  description: string | null;
  categoryId: string;
  brandId: string | null;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  priceMode: "FIXED" | "QUOTE";
  price: number | null;
  compareAtPrice: number | null;
  stockStatus: "IN_STOCK" | "ON_ORDER" | "OUT_OF_STOCK";
  stockQty: number | null;
  warrantyMonths: number | null;
  isFeatured: boolean;
  features: string[];
  includes: string[];
  accessories: string[];
  specs: { label: string; value: string }[];
  documents: { title: string; url: string }[];
  updatedAt: string;
};

const input =
  "h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";
const area = cn(input, "h-auto resize-y py-2 leading-relaxed");
const btn =
  "inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted disabled:opacity-60";

/* ----------------------------------------------------------------- form */

/**
 * Field ids are unique per form: Next keeps the previous page (hidden) for back
 * navigation, so two product forms can be in the document at once.
 */
const FormId = createContext("f");

export function ProductForm({
  product,
  options,
  photos,
}: {
  product?: ProductFormValues;
  options: ProductFormOptions;
  /** Photo manager, shown in the main column (edit page only). */
  photos?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState<
    ProductFormState,
    FormData
  >(saveProduct, {});
  const [dirty, setDirty] = useState(false);
  const [priceMode, setPriceMode] = useState(product?.priceMode ?? "QUOTE");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const slugTouched = useRef(Boolean(product));
  // Category and brand lists grow when one is added from here ("New category")
  const [opts, setOpts] = useState(options);
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [brandId, setBrandId] = useState(product?.brandId ?? "");
  const [adding, setAdding] = useState<"category" | "brand" | null>(null);
  const errors = state.fieldErrors ?? {};

  const categoryAdded = (item: TaxonomyItem) => {
    setOpts((o) => ({
      ...o,
      categories: item.parentId
        ? o.categories.map((c) =>
            c.id === item.parentId
              ? {
                  ...c,
                  children: [...c.children, { id: item.id, name: item.name }],
                }
              : c,
          )
        : [...o.categories, { id: item.id, name: item.name, children: [] }],
    }));
    setCategoryId(item.id);
    setDirty(true);
    setAdding(null);
  };

  const brandAdded = (item: TaxonomyItem) => {
    setOpts((o) => ({
      ...o,
      brands: [...o.brands, { id: item.id, name: item.name }].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }));
    setBrandId(item.id);
    setDirty(true);
    setAdding(null);
  };
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;

  // Saved: the page re-renders with the new values; nothing is unsaved any more
  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Jump to the first field with a problem
  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) document.getElementById(`${uid}-${first}`)?.focus();
  }, [state, uid]);

  return (
    <FormId.Provider value={uid}>
      <form
        noValidate
        onChange={() => setDirty(true)}
        // Submit manually so React doesn't clear the form when the server sends back errors
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => formAction(data));
        }}
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        {product ? (
          <>
            <input type="hidden" name="id" value={product.id} />
            <input
              type="hidden"
              name="updatedAt"
              value={state.updatedAt ?? product.updatedAt}
            />
          </>
        ) : null}

        <div className="min-w-0 space-y-6">
          <Section title="Basic details">
            <Field
              label="Product name"
              name="name"
              error={errors.name}
              required
            >
              <input
                id={fid("name")}
                name="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched.current) setSlug(toSlug(e.target.value));
                }}
                maxLength={200}
                required
                aria-invalid={Boolean(errors.name)}
                className={input}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Model" name="model" error={errors.model}>
                <input
                  id={fid("model")}
                  name="model"
                  defaultValue={product?.model ?? ""}
                  maxLength={100}
                  aria-invalid={Boolean(errors.model)}
                  className={input}
                />
              </Field>
              <Field
                label="SKU"
                name="sku"
                error={errors.sku}
                hint="Your own stock code. Must be unique."
              >
                <input
                  id={fid("sku")}
                  name="sku"
                  defaultValue={product?.sku ?? ""}
                  maxLength={64}
                  aria-invalid={Boolean(errors.sku)}
                  className={input}
                />
              </Field>
            </div>
            <Field
              label="Web address"
              name="slug"
              error={errors.slug}
              hint={
                product
                  ? "Changing this breaks old links and bookmarks to the product."
                  : "Filled in from the name. Lowercase letters, numbers and dashes."
              }
            >
              <div className="flex items-center rounded-lg border bg-muted/40 shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                <span className="shrink-0 pl-3 text-sm text-muted-foreground">
                  /product/
                </span>
                <input
                  id={fid("slug")}
                  name="slug"
                  value={slug}
                  onChange={(e) => {
                    slugTouched.current = true;
                    setSlug(e.target.value);
                  }}
                  maxLength={120}
                  aria-invalid={Boolean(errors.slug)}
                  className="h-10 min-w-0 flex-1 rounded-r-lg bg-background px-2 text-sm outline-none"
                />
              </div>
            </Field>
            <Field
              label="Summary"
              name="summary"
              error={errors.summary}
              hint="One or two sentences for listings and search results."
            >
              <textarea
                id={fid("summary")}
                name="summary"
                rows={2}
                defaultValue={product?.summary ?? ""}
                maxLength={400}
                aria-invalid={Boolean(errors.summary)}
                className={area}
              />
            </Field>
            <Field
              label="Description"
              name="description"
              error={errors.description}
              hint="Leave a blank line between paragraphs."
            >
              <textarea
                id={fid("description")}
                name="description"
                rows={8}
                defaultValue={product?.description ?? ""}
                maxLength={20_000}
                aria-invalid={Boolean(errors.description)}
                className={area}
              />
            </Field>
          </Section>

          {photos}

          <Section title="Highlights and contents">
            <Field
              label="Highlights"
              name="features"
              error={errors.features}
              hint="One per line. Shown as bullets next to the photos. Leave empty to use the first specifications."
            >
              <textarea
                id={fid("features")}
                name="features"
                rows={4}
                defaultValue={product?.features.join("\n")}
                aria-invalid={Boolean(errors.features)}
                className={area}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="In the box"
                name="includes"
                error={errors.includes}
                hint="One item per line."
              >
                <textarea
                  id={fid("includes")}
                  name="includes"
                  rows={4}
                  defaultValue={product?.includes.join("\n")}
                  aria-invalid={Boolean(errors.includes)}
                  className={area}
                />
              </Field>
              <Field
                label="Optional accessories"
                name="accessories"
                error={errors.accessories}
                hint="One item per line."
              >
                <textarea
                  id={fid("accessories")}
                  name="accessories"
                  rows={4}
                  defaultValue={product?.accessories.join("\n")}
                  aria-invalid={Boolean(errors.accessories)}
                  className={area}
                />
              </Field>
            </div>
          </Section>

          <Section title="Specifications">
            <SpecsEditor
              initial={product?.specs ?? []}
              error={errors.specs}
              onEdit={() => setDirty(true)}
            />
          </Section>

          <Section title="Manuals and datasheets">
            <DocumentsEditor
              initial={product?.documents ?? []}
              error={errors.documents}
              onEdit={() => setDirty(true)}
            />
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Visibility">
            <fieldset className="space-y-2">
              <legend className="sr-only">Status</legend>
              {(
                [
                  ["ACTIVE", "Shown in the store."],
                  ["DRAFT", "Hidden while you work on it."],
                  ["ARCHIVED", "Hidden; no longer sold."],
                ] as const
              ).map(([value, text]) => (
                <label
                  key={value}
                  className="flex cursor-pointer gap-3 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5"
                >
                  <input
                    type="radio"
                    name="status"
                    value={value}
                    defaultChecked={(product?.status ?? "DRAFT") === value}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    <span className="block font-medium">
                      {productStatusName[value]}
                    </span>
                    <span className="text-muted-foreground">{text}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={product?.isFeatured}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                <span className="block font-medium">Recommended</span>
                <span className="text-muted-foreground">
                  Listed first in its category.
                </span>
              </span>
            </label>
          </Section>

          <Section title="Price">
            <fieldset className="grid grid-cols-2 gap-1 rounded-lg border p-1">
              <legend className="sr-only">Price type</legend>
              {(
                [
                  ["FIXED", "Fixed price"],
                  ["QUOTE", "On request"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="cursor-pointer rounded-md px-2 py-1.5 text-center text-sm font-medium text-muted-foreground has-checked:bg-primary has-checked:text-primary-foreground"
                >
                  <input
                    type="radio"
                    name="priceMode"
                    value={value}
                    checked={priceMode === value}
                    onChange={() => setPriceMode(value)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {priceMode === "FIXED" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Price (৳)"
                  name="price"
                  error={errors.price}
                  required
                >
                  <input
                    id={fid("price")}
                    name="price"
                    inputMode="numeric"
                    defaultValue={product?.price ?? ""}
                    aria-invalid={Boolean(errors.price)}
                    className={input}
                  />
                </Field>
                <Field
                  label="Was (৳)"
                  name="compareAtPrice"
                  error={errors.compareAtPrice}
                >
                  <input
                    id={fid("compareAtPrice")}
                    name="compareAtPrice"
                    inputMode="numeric"
                    defaultValue={product?.compareAtPrice ?? ""}
                    aria-invalid={Boolean(errors.compareAtPrice)}
                    className={input}
                  />
                </Field>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Customers ask for a quotation instead of ordering.
              </p>
            )}
          </Section>

          <Section title="Stock">
            <Field
              label="Availability"
              name="stockStatus"
              error={errors.stockStatus}
            >
              <select
                id={fid("stockStatus")}
                name="stockStatus"
                defaultValue={product?.stockStatus ?? "ON_ORDER"}
                className={input}
              >
                {Object.entries(stockStatusName).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantity" name="stockQty" error={errors.stockQty}>
                <input
                  id={fid("stockQty")}
                  name="stockQty"
                  inputMode="numeric"
                  defaultValue={product?.stockQty ?? ""}
                  aria-invalid={Boolean(errors.stockQty)}
                  className={input}
                />
              </Field>
              <Field
                label="Warranty (months)"
                name="warrantyMonths"
                error={errors.warrantyMonths}
              >
                <input
                  id={fid("warrantyMonths")}
                  name="warrantyMonths"
                  inputMode="numeric"
                  defaultValue={product?.warrantyMonths ?? ""}
                  aria-invalid={Boolean(errors.warrantyMonths)}
                  className={input}
                />
              </Field>
            </div>
          </Section>

          <Section title="Organisation">
            <Field
              label="Category"
              name="categoryId"
              error={errors.categoryId}
              required
            >
              <select
                id={fid("categoryId")}
                name="categoryId"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-invalid={Boolean(errors.categoryId)}
                className={input}
              >
                <option value="" disabled>
                  Choose…
                </option>
                {opts.categories.map((c) =>
                  c.children.length ? (
                    <optgroup key={c.id} label={c.name}>
                      <option value={c.id}>{c.name} (general)</option>
                      {c.children.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ),
                )}
              </select>
              <button
                type="button"
                onClick={() => setAdding("category")}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                New category
              </button>
            </Field>
            <Field label="Brand" name="brandId" error={errors.brandId}>
              <select
                id={fid("brandId")}
                name="brandId"
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                aria-invalid={Boolean(errors.brandId)}
                className={input}
              >
                <option value="">No brand</option>
                {opts.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setAdding("brand")}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                New brand
              </button>
            </Field>
            {adding === "category" ? (
              <CategoryDialog
                parents={opts.categories.map((c) => ({
                  id: c.id,
                  name: c.name,
                }))}
                parentId={
                  // Suggest the top-level category already chosen
                  opts.categories.find(
                    (c) =>
                      c.id === categoryId ||
                      c.children.some((s) => s.id === categoryId),
                  )?.id ?? null
                }
                onClose={() => setAdding(null)}
                onSaved={categoryAdded}
              />
            ) : null}
            {adding === "brand" ? (
              <BrandDialog
                onClose={() => setAdding(null)}
                onSaved={brandAdded}
              />
            ) : null}
          </Section>
        </div>

        {/* Always-reachable save bar */}
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:shadow-sm lg:col-span-2">
          <p
            role={state.error && !pending ? "alert" : "status"}
            className={cn(
              "mr-auto text-sm",
              state.error && !pending
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            {pending
              ? "Saving…"
              : (state.error ??
                (dirty ? "Unsaved changes" : state.ok ? "Saved" : ""))}
          </p>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            {product ? "Save changes" : "Create product"}
          </button>
        </div>
      </form>
    </FormId.Provider>
  );
}

/* ------------------------------------------------------------- pieces */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-background shadow-xs">
      <h2 className="border-b px-5 py-3.5 font-heading text-base font-semibold">
        {title}
      </h2>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  name,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const formId = useContext(FormId);
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={`${formId}-${name}`}
        className="block text-sm font-medium"
      >
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Rows with stable keys, so editing and reordering doesn't mix up inputs. */
function useRows<T extends object>(initial: T[]) {
  const next = useRef(0);
  const withKey = (row: T) => ({ ...row, key: next.current++ });
  const [rows, setRows] = useState(() => initial.map(withKey));
  const focusKey = useRef(-1);
  return {
    rows,
    add: (row: T) => {
      const added = withKey(row);
      focusKey.current = added.key;
      setRows((r) => [...r, added]);
    },
    /** Ref for a row's first input: puts the cursor in a row just added. */
    focusIfNew: (key: number) => (el: HTMLInputElement | null) => {
      if (el && key === focusKey.current) {
        el.focus();
        focusKey.current = -1;
      }
    },
    update: (key: number, patch: Partial<T>) =>
      setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x))),
    remove: (key: number) => setRows((r) => r.filter((x) => x.key !== key)),
    move: (key: number, by: -1 | 1) =>
      setRows((r) => {
        const i = r.findIndex((x) => x.key === key);
        const j = i + by;
        if (i < 0 || j < 0 || j >= r.length) return r;
        const copy = [...r];
        [copy[i], copy[j]] = [copy[j], copy[i]];
        return copy;
      }),
  };
}

const iconBtn =
  "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";

function SpecsEditor({
  initial,
  error,
  onEdit,
}: {
  initial: { label: string; value: string }[];
  error?: string;
  onEdit: () => void;
}) {
  const { rows, add, update, remove, move, focusIfNew } = useRows(initial);
  const json = JSON.stringify(
    rows
      .map(({ label, value }) => ({ label: label.trim(), value: value.trim() }))
      .filter((r) => r.label),
  );
  const edit =
    <A extends unknown[]>(fn: (...a: A) => void) =>
    (...a: A) => {
      fn(...a);
      onEdit();
    };

  return (
    <div className="space-y-3">
      <input type="hidden" name="specs" value={json} />
      <p className="text-xs text-muted-foreground">
        A name with no value becomes a heading. Separate table cells with{" "}
        <kbd className="rounded border px-1">|</kbd>.
      </p>
      {rows.length ? (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                ref={focusIfNew(r.key)}
                aria-label={`Specification ${i + 1} name`}
                placeholder="Name"
                value={r.label}
                maxLength={120}
                onChange={(e) => edit(update)(r.key, { label: e.target.value })}
                className={cn(
                  input,
                  "sm:w-56 sm:shrink-0",
                  !r.value && r.label && "font-semibold",
                )}
              />
              <input
                aria-label={`Specification ${i + 1} value`}
                placeholder="Value"
                value={r.value}
                maxLength={500}
                onChange={(e) => edit(update)(r.key, { value: e.target.value })}
                className={cn(input, "min-w-0 flex-1")}
              />
              <span className="flex">
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === 0}
                  onClick={() => edit(move)(r.key, -1)}
                  aria-label="Move up"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === rows.length - 1}
                  onClick={() => edit(move)(r.key, 1)}
                  aria-label="Move down"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => edit(remove)(r.key)}
                  aria-label="Remove"
                >
                  <X className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No specifications yet.</p>
      )}
      <button
        type="button"
        onClick={() => edit(add)({ label: "", value: "" })}
        className={btn}
      >
        <Plus className="size-4" aria-hidden="true" />
        Add specification
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function DocumentsEditor({
  initial,
  error,
  onEdit,
}: {
  initial: { title: string; url: string }[];
  error?: string;
  onEdit: () => void;
}) {
  const { rows, add, update, remove, focusIfNew } = useRows(initial);
  const json = JSON.stringify(
    rows
      .map(({ title, url }) => ({ title: title.trim(), url: url.trim() }))
      .filter((r) => r.title || r.url),
  );

  return (
    <div className="space-y-3">
      <input type="hidden" name="documents" value={json} />
      <p className="text-xs text-muted-foreground">
        Leave the link empty to list a document customers can request.
      </p>
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                ref={focusIfNew(r.key)}
                aria-label={`Document ${i + 1} title`}
                placeholder="Title, e.g. User manual"
                value={r.title}
                maxLength={160}
                onChange={(e) => {
                  update(r.key, { title: e.target.value });
                  onEdit();
                }}
                className={cn(input, "sm:w-56 sm:shrink-0")}
              />
              <input
                aria-label={`Document ${i + 1} link`}
                placeholder="https://…"
                type="url"
                value={r.url}
                maxLength={1000}
                onChange={(e) => {
                  update(r.key, { url: e.target.value });
                  onEdit();
                }}
                className={cn(input, "min-w-0 flex-1")}
              />
              <button
                type="button"
                className={iconBtn}
                onClick={() => {
                  remove(r.key);
                  onEdit();
                }}
                aria-label="Remove"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        onClick={() => {
          add({ title: "", url: "" });
          onEdit();
        }}
        className={btn}
      >
        <Plus className="size-4" aria-hidden="true" />
        Add document
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------ header actions */

/** View, duplicate and (admins only) delete, for the page header. */
export function ProductActions({
  id,
  name,
  href,
  canDelete,
  usedIn,
}: {
  id: string;
  name: string;
  /** Storefront link; null while the product isn't published. */
  href: string | null;
  canDelete: boolean;
  /** Orders + quotations that mention it (they keep their own copy). */
  usedIn: number;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Both actions redirect on success; they only return when something went wrong
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError(null);
      const res = (await fn()) as { error?: string } | undefined;
      if (res?.error) setError(res.error);
    });

  return (
    <>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={btn}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          View in store
        </a>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => duplicateProduct(id))}
        className={btn}
      >
        <Copy className="size-4" aria-hidden="true" />
        Duplicate
      </button>
      {canDelete ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const note = usedIn
              ? `\n\nIt appears in ${usedIn} order${usedIn === 1 ? "" : "s"} or quotation${usedIn === 1 ? "" : "s"}; those keep their copy of the name and price.`
              : "";
            if (
              window.confirm(
                `Delete “${name}” permanently? Its photos are deleted too. This can't be undone.${note}\n\nTo just hide it, choose Archived instead.`,
              )
            ) {
              run(() => deleteProduct(id));
            }
          }}
          className={cn(
            btn,
            "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
          )}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="size-4" aria-hidden="true" />
          )}
          Delete
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}
