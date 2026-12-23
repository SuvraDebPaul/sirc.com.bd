// src/components/admin/product-form.tsx
// Add / edit a product. One form posts everything to saveProduct; lists (specs, documents)
// are edited as rows and sent as JSON.
"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Boxes,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FolderTree,
  Gauge,
  Layers,
  ListChecks,
  Loader2,
  type LucideIcon,
  MessageSquareQuote,
  Package,
  Plus,
  ShieldCheck,
  Tag,
  Tags,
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
import { Dialog } from "./dialog";
import { area, btn, card, danger, input, primary } from "./styles";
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
  countryOfOrigin: string | null;
  isFeatured: boolean;
  features: string[];
  includes: string[];
  accessories: string[];
  specs: { label: string; value: string }[];
  documents: { title: string; url: string }[];
  updatedAt: string;
};

const SUMMARY_MAX = 400;

const statusOptions = [
  ["ACTIVE", "Shown in the store.", "bg-emerald-500 ring-emerald-500/15"],
  ["DRAFT", "Hidden while you work on it.", "bg-amber-500 ring-amber-500/15"],
  ["ARCHIVED", "Hidden; no longer sold.", "bg-zinc-400 ring-zinc-400/20"],
] as const;

/* ----------------------------------------------------------------- form */

/**
 * Field ids are unique per form: Next keeps the previous page (hidden) for back
 * navigation, so two product forms can be in the document at once.
 */
const FormId = createContext("f");

/** Suggestions for "Country of origin" (any text is allowed). */
const ORIGINS = [
  "USA",
  "UK",
  "Germany",
  "Japan",
  "China",
  "Taiwan",
  "South Korea",
  "Italy",
  "France",
  "Switzerland",
  "India",
  "Singapore",
  "Malaysia",
  "Bangladesh",
];

export function ProductForm({
  product,
  options,
  photos,
  photoCount = 0,
}: {
  product?: ProductFormValues;
  options: ProductFormOptions;
  /** Photo manager, shown in the main column (edit page only). */
  photos?: ReactNode;
  /** Saved photos, for the listing checklist. */
  photoCount?: number;
}) {
  const [state, formAction, pending] = useActionState<
    ProductFormState,
    FormData
  >(saveProduct, {});
  const [dirty, setDirty] = useState(false);
  const [priceMode, setPriceMode] = useState(product?.priceMode ?? "QUOTE");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [summaryLength, setSummaryLength] = useState(
    product?.summary?.length ?? 0,
  );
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

  /** Scrolls to a field (or section) and puts the cursor in it. */
  const jumpTo = (target: string) => {
    const el = document.getElementById(fid(target));
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el.matches("input, textarea, select")) {
      el.focus({ preventScroll: true });
    }
  };

  const checks = product
    ? [
        { label: "At least one photo", done: photoCount > 0, target: "photos" },
        { label: "Summary", done: Boolean(product.summary), target: "summary" },
        {
          label: "Description",
          done: Boolean(product.description),
          target: "description",
        },
        {
          label: "Highlights",
          done: product.features.length > 0,
          target: "features",
        },
        {
          label: "Specifications",
          done: product.specs.length > 0,
          target: "specs",
        },
        { label: "Brand", done: Boolean(product.brandId), target: "brandId" },
      ]
    : [];
  const doneCount = checks.filter((c) => c.done).length;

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
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]"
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
          <Section
            icon={FileText}
            title="Basic details"
            description="The name, codes and words customers read on the product page."
          >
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
                className={cn(input, "h-11 text-base font-medium")}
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
                  className={cn(input, "font-mono text-[13px]")}
                />
              </Field>
              <Field
                label="Country of origin"
                name="countryOfOrigin"
                error={errors.countryOfOrigin}
                hint="Where it's made. Shown on the product page and quotations."
              >
                <input
                  id={fid("countryOfOrigin")}
                  name="countryOfOrigin"
                  defaultValue={product?.countryOfOrigin ?? ""}
                  maxLength={60}
                  list={fid("origin-list")}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.countryOfOrigin)}
                  className={input}
                />
                <datalist id={fid("origin-list")}>
                  {ORIGINS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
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
              <div
                className={cn(
                  "flex items-center overflow-hidden rounded-lg border border-input bg-background shadow-xs transition-[border-color,box-shadow] hover:border-foreground/25 focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10",
                  errors.slug && "border-destructive",
                )}
              >
                <span className="flex h-10 shrink-0 items-center border-r bg-muted/50 px-3 text-sm text-muted-foreground">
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
                  className="h-10 min-w-0 flex-1 bg-background px-3 text-sm outline-none"
                />
              </div>
            </Field>
            <Field
              label="Summary"
              name="summary"
              error={errors.summary}
              hint="One or two sentences for listings and search results."
              counter={`${summaryLength}/${SUMMARY_MAX}`}
            >
              <textarea
                id={fid("summary")}
                name="summary"
                rows={2}
                defaultValue={product?.summary ?? ""}
                maxLength={SUMMARY_MAX}
                onChange={(e) => setSummaryLength(e.target.value.length)}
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
                rows={9}
                defaultValue={product?.description ?? ""}
                maxLength={20_000}
                aria-invalid={Boolean(errors.description)}
                className={area}
              />
            </Field>
          </Section>

          {photos ? (
            <div id={fid("photos")} className="scroll-mt-24">
              {photos}
            </div>
          ) : null}

          <Section
            icon={ListChecks}
            title="Highlights and contents"
            description="Bullet points beside the photos, and what comes in the box."
          >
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

          <Section
            id={fid("specs")}
            icon={Gauge}
            title="Specifications"
            description="The technical table on the product page."
          >
            <SpecsEditor
              initial={product?.specs ?? []}
              error={errors.specs}
              onEdit={() => setDirty(true)}
            />
          </Section>

          <Section
            icon={FileDown}
            title="Manuals and datasheets"
            description="Downloads listed under the specifications."
          >
            <DocumentsEditor
              initial={product?.documents ?? []}
              error={errors.documents}
              onEdit={() => setDirty(true)}
            />
          </Section>
        </div>

        <div className="space-y-6">
          {product ? (
            <section className={cn(card, "p-5")}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-sm font-semibold">
                  Listing quality
                </h2>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset",
                    doneCount === checks.length
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                      : "bg-amber-50 text-amber-800 ring-amber-600/25",
                  )}
                >
                  {doneCount}/{checks.length}
                </span>
              </div>
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Listing quality"
                aria-valuemin={0}
                aria-valuemax={checks.length}
                aria-valuenow={doneCount}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width]",
                    doneCount === checks.length
                      ? "bg-emerald-500"
                      : "bg-amber-500",
                  )}
                  style={{ width: `${(doneCount / checks.length) * 100}%` }}
                />
              </div>
              <ul className="mt-4 space-y-0.5">
                {checks.map((c) => (
                  <li key={c.label}>
                    <button
                      type="button"
                      onClick={() => jumpTo(c.target)}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                    >
                      {c.done ? (
                        <CheckCircle2
                          className="size-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="size-4 shrink-0 text-muted-foreground/50"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          "flex-1",
                          c.done ? "text-muted-foreground" : "font-medium",
                        )}
                      >
                        {c.label}
                        <span className="sr-only">
                          {c.done ? " (done)" : " (missing)"}
                        </span>
                      </span>
                      {c.done ? null : (
                        <span className="text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          Add
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                As last saved. Complete listings get more leads.
              </p>
            </section>
          ) : null}

          <Section icon={Eye} title="Visibility">
            <fieldset className="space-y-2">
              <legend className="sr-only">Status</legend>
              {statusOptions.map(([value, text, dot]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors hover:bg-muted/40 has-checked:border-primary/50 has-checked:bg-primary/[0.04] has-checked:ring-1 has-checked:ring-primary/20 has-focus-visible:ring-4 has-focus-visible:ring-primary/15"
                >
                  <input
                    type="radio"
                    name="status"
                    value={value}
                    defaultChecked={(product?.status ?? "DRAFT") === value}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 shrink-0 rounded-full ring-4", dot)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {productStatusName[value]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {text}
                    </span>
                  </span>
                  <Check
                    className="size-4 shrink-0 text-primary opacity-0 peer-checked:opacity-100"
                    aria-hidden="true"
                  />
                </label>
              ))}
            </fieldset>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors hover:bg-muted/40 has-checked:border-violet-300 has-checked:bg-violet-50/60">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Recommended</span>
                <span className="text-xs text-muted-foreground">
                  Listed first in its category.
                </span>
              </span>
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={product?.isFeatured}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="relative h-5 w-9 shrink-0 rounded-full bg-muted-foreground/25 transition-colors peer-checked:bg-violet-600 peer-focus-visible:ring-4 peer-focus-visible:ring-violet-500/20 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
              />
            </label>
          </Section>

          <Section icon={Tags} title="Price">
            <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1">
              <legend className="sr-only">Price type</legend>
              {(
                [
                  ["FIXED", "Fixed price", Tag],
                  ["QUOTE", "On request", MessageSquareQuote],
                ] as const
              ).map(([value, label, Icon]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-primary/30"
                >
                  <input
                    type="radio"
                    name="priceMode"
                    value={value}
                    checked={priceMode === value}
                    onChange={() => setPriceMode(value)}
                    className="sr-only"
                  />
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </label>
              ))}
            </fieldset>
            {priceMode === "FIXED" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Price" name="price" error={errors.price} required>
                  <Affix before="৳">
                    <input
                      id={fid("price")}
                      name="price"
                      inputMode="numeric"
                      defaultValue={product?.price ?? ""}
                      aria-invalid={Boolean(errors.price)}
                      className={cn(input, "pl-8 font-medium tabular-nums")}
                    />
                  </Affix>
                </Field>
                <Field
                  label="Was"
                  name="compareAtPrice"
                  error={errors.compareAtPrice}
                  hint="Shown crossed out."
                >
                  <Affix before="৳">
                    <input
                      id={fid("compareAtPrice")}
                      name="compareAtPrice"
                      inputMode="numeric"
                      defaultValue={product?.compareAtPrice ?? ""}
                      aria-invalid={Boolean(errors.compareAtPrice)}
                      className={cn(input, "pl-8 tabular-nums")}
                    />
                  </Affix>
                </Field>
              </div>
            ) : (
              <p className="flex gap-2.5 rounded-xl bg-sky-50 p-3 text-sm text-sky-900 ring-1 ring-sky-600/15 ring-inset">
                <MessageSquareQuote
                  className="mt-0.5 size-4 shrink-0 text-sky-600"
                  aria-hidden="true"
                />
                Customers ask for a quotation instead of ordering.
              </p>
            )}
          </Section>

          <Section icon={Boxes} title="Website availability and warranty">
            <Field
              label="Shown on the website"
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
                <Affix icon={Package}>
                  <input
                    id={fid("stockQty")}
                    name="stockQty"
                    inputMode="numeric"
                    defaultValue={product?.stockQty ?? ""}
                    aria-invalid={Boolean(errors.stockQty)}
                    className={cn(input, "pl-9 tabular-nums")}
                  />
                </Affix>
              </Field>
              <Field
                label="Warranty"
                name="warrantyMonths"
                error={errors.warrantyMonths}
              >
                <Affix icon={ShieldCheck} after="months">
                  <input
                    id={fid("warrantyMonths")}
                    name="warrantyMonths"
                    inputMode="numeric"
                    defaultValue={product?.warrantyMonths ?? ""}
                    aria-invalid={Boolean(errors.warrantyMonths)}
                    className={cn(input, "pr-16 pl-9 tabular-nums")}
                  />
                </Affix>
              </Field>
            </div>
          </Section>

          <Section icon={FolderTree} title="Organisation">
            <Field
              label="Category"
              name="categoryId"
              error={errors.categoryId}
              required
              action={
                <button
                  type="button"
                  onClick={() => setAdding("category")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  New
                </button>
              }
            >
              <Affix icon={Layers}>
                <select
                  id={fid("categoryId")}
                  name="categoryId"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  aria-invalid={Boolean(errors.categoryId)}
                  className={cn(input, "pl-9")}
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
              </Affix>
            </Field>
            <Field
              label="Brand"
              name="brandId"
              error={errors.brandId}
              action={
                <button
                  type="button"
                  onClick={() => setAdding("brand")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  New
                </button>
              }
            >
              <Affix icon={Tag}>
                <select
                  id={fid("brandId")}
                  name="brandId"
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  aria-invalid={Boolean(errors.brandId)}
                  className={cn(input, "pl-9")}
                >
                  <option value="">No brand</option>
                  {opts.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Affix>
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
        <div className="sticky bottom-4 z-20 lg:col-span-2">
          <div
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur transition-colors sm:px-5",
              dirty && !pending && "border-amber-500/40",
            )}
          >
            <div
              role={state.error && !pending ? "alert" : "status"}
              className="mr-auto min-w-0 text-sm"
            >
              {pending ? (
                <span className="text-muted-foreground">Saving…</span>
              ) : state.error ? (
                <span className="text-destructive">{state.error}</span>
              ) : dirty ? (
                <span className="inline-flex items-center gap-2 font-medium text-amber-800">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60" />
                    <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
                  </span>
                  Unsaved changes
                </span>
              ) : state.ok ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <Check className="size-4" aria-hidden="true" />
                  Saved
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {product
                    ? "No changes yet"
                    : "Fill in the details, then create the product."}
                </span>
              )}
            </div>
            <button type="submit" disabled={pending} className={primary}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              {product ? "Save changes" : "Create product"}
            </button>
          </div>
        </div>
      </form>
    </FormId.Provider>
  );
}

/* ------------------------------------------------------------- pieces */

function Section({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn(card, "scroll-mt-24 overflow-hidden")}>
      <header className="flex items-center gap-3 border-b bg-muted/20 px-5 py-3.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15"
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="font-heading text-sm font-semibold">{title}</h2>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </header>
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
  counter,
  action,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Right of the label, e.g. "120/400". */
  counter?: string;
  /** Small link right of the label, e.g. "+ New". */
  action?: ReactNode;
  children: ReactNode;
}) {
  const formId = useContext(FormId);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={`${formId}-${name}`}
          className="block text-sm font-medium"
        >
          {label}
          {required ? <span className="text-destructive"> *</span> : null}
        </label>
        {counter ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {counter}
          </span>
        ) : null}
        {action}
      </div>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Icon or text inside an input's edges (৳ before, "months" after). */
function Affix({
  icon: Icon,
  before,
  after,
  children,
}: {
  icon?: LucideIcon;
  before?: string;
  after?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      {Icon || before ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-sm font-medium text-muted-foreground"
        >
          {Icon ? <Icon className="size-4" /> : before}
        </span>
      ) : null}
      {children}
      {after ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-xs text-muted-foreground"
        >
          {after}
        </span>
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
      {rows.length ? (
        <div className="overflow-hidden rounded-xl border">
          <div
            aria-hidden="true"
            className="hidden grid-cols-[2rem_14rem_minmax(0,1fr)_7.5rem] gap-2 border-b bg-muted/40 px-3 py-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase sm:grid"
          >
            <span>#</span>
            <span>Name</span>
            <span>Value</span>
            <span />
          </div>
          <ol className="divide-y">
            {rows.map((r, i) => {
              const heading = Boolean(r.label) && !r.value;
              return (
                <li
                  key={r.key}
                  className={cn(
                    "grid gap-2 p-2 sm:grid-cols-[2rem_14rem_minmax(0,1fr)_7.5rem] sm:items-center sm:px-3",
                    heading && "bg-muted/40",
                  )}
                >
                  <span className="hidden text-xs font-medium text-muted-foreground tabular-nums sm:block">
                    {i + 1}
                  </span>
                  <input
                    ref={focusIfNew(r.key)}
                    aria-label={`Specification ${i + 1} name`}
                    placeholder="Name"
                    value={r.label}
                    maxLength={120}
                    onChange={(e) =>
                      edit(update)(r.key, { label: e.target.value })
                    }
                    className={cn(input, "h-9", heading && "font-semibold")}
                  />
                  <input
                    aria-label={`Specification ${i + 1} value`}
                    placeholder={heading ? "Heading row" : "Value"}
                    value={r.value}
                    maxLength={500}
                    onChange={(e) =>
                      edit(update)(r.key, { value: e.target.value })
                    }
                    className={cn(input, "h-9 min-w-0")}
                  />
                  <span className="flex justify-end">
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
                      className={cn(
                        iconBtn,
                        "hover:bg-destructive/10 hover:text-destructive",
                      )}
                      onClick={() => edit(remove)(r.key)}
                      aria-label="Remove"
                    >
                      <X className="size-4" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <EmptyRows icon={Gauge} text="No specifications yet." />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => edit(add)({ label: "", value: "" })}
          className={btn}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add specification
        </button>
        <p className="text-xs text-muted-foreground">
          A name with no value becomes a heading. Separate table cells with{" "}
          <kbd className="rounded border bg-muted px-1 font-mono">|</kbd>.
        </p>
      </div>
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
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/20 p-2 sm:flex-nowrap"
            >
              <span
                aria-hidden="true"
                className="hidden size-9 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground ring-1 ring-border sm:grid"
              >
                <FileText className="size-4" />
              </span>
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
                className={cn(input, "h-9 sm:w-56 sm:shrink-0")}
              />
              <input
                aria-label={`Document ${i + 1} link`}
                placeholder="https://… (empty: customers request it)"
                type="url"
                value={r.url}
                maxLength={1000}
                onChange={(e) => {
                  update(r.key, { url: e.target.value });
                  onEdit();
                }}
                className={cn(input, "h-9 min-w-0 flex-1")}
              />
              <button
                type="button"
                className={cn(
                  iconBtn,
                  "hover:bg-destructive/10 hover:text-destructive",
                )}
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
      ) : (
        <EmptyRows icon={FileDown} text="No manuals or datasheets yet." />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <p className="text-xs text-muted-foreground">
          Leave the link empty to list a document customers can request.
        </p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function EmptyRows({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/20 px-4 py-5 text-sm text-muted-foreground">
      <Icon className="size-5 shrink-0 opacity-60" aria-hidden="true" />
      {text}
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
  photos = 0,
}: {
  id: string;
  name: string;
  /** Storefront link; null while the product isn't published. */
  href: string | null;
  canDelete: boolean;
  /** Orders + quotations that mention it (they keep their own copy). */
  usedIn: number;
  /** Photos deleted with it. */
  photos?: number;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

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
            setError(null);
            setConfirming(true);
          }}
          className={cn(
            btn,
            "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
          )}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Delete
        </button>
      ) : null}
      {error && !confirming ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {confirming ? (
        <Dialog
          title="Delete product"
          onClose={() => {
            if (!pending) setConfirming(false);
          }}
        >
          <div className="space-y-4">
            <div className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <AlertTriangle
                className="mt-0.5 size-5 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div className="space-y-2">
                <p>
                  This permanently deletes <strong>{name}</strong>.
                </p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>
                    {photos
                      ? `Its ${photos === 1 ? "photo is" : `${photos} photos are`} deleted too, along with its details and history.`
                      : "Its details and history are deleted too."}
                  </li>
                  {usedIn ? (
                    <li>
                      It appears in {usedIn} order{usedIn === 1 ? "" : "s"} or
                      quotation{usedIn === 1 ? "" : "s"}. Those keep their copy
                      of the name and price, so your sales history stays
                      complete.
                    </li>
                  ) : null}
                  <li>Links to its page stop working.</li>
                </ul>
                <p className="font-medium">This can't be undone.</p>
              </div>
            </div>
            <p className="flex gap-2.5 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
              <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Only want to take it off the store? Set{" "}
                <strong className="font-medium text-foreground">
                  Visibility
                </strong>{" "}
                to{" "}
                <strong className="font-medium text-foreground">
                  Archived
                </strong>{" "}
                and save instead. You can bring it back any time.
              </span>
            </p>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
              <button
                type="button"
                disabled={pending}
                onClick={() => setConfirming(false)}
                className={btn}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => deleteProduct(id))}
                className={danger}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="size-4" aria-hidden="true" />
                )}
                {pending ? "Deleting…" : "Delete product"}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
