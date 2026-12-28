// src/components/admin/product-form.tsx
// Add or edit a product: its photos, details, price, the text on its page, specifications
// and documents. The dark card follows along and lists what's still missing. Photos save by
// themselves (image-manager.tsx); everything else saves together.
"use client";

import Link from "next/link";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import { toSlug } from "@/config/site";
import {
  productStatusName,
  stockStatuses,
  stockStatusName,
} from "@/lib/admin/labels";
import {
  type ProductFormState,
  saveProduct,
} from "@/lib/admin/product-actions";
import type { TaxonomyItem } from "@/lib/admin/taxonomy-actions";
import {
  blankProduct,
  LIMITS,
  missingFrom,
  type ProductFormValues,
  toFormData,
} from "@/lib/catalog/form";
import { formatPrice } from "@/lib/catalog/format";
import {
  fullName,
  mainName,
  orderName,
  readName,
  shownName,
} from "@/lib/catalog/naming";
import { DEFAULT_ORIGIN } from "@/lib/quotations/text";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, StillMissing, useFirstError } from "./form-layout";
import { DocumentsEditor, SpecsEditor } from "./product-rows";
import { AmountInput, FormSection } from "./purchase-parts";
import { area, input } from "./styles";
import { BrandDialog, CategoryDialog } from "./taxonomy-forms";

type Option = { id: string; name: string };

export type ProductFormOptions = {
  categories: (Option & { children: Option[] })[];
  brands: Option[];
};

/** What the card tells about a saved product. */
export type ProductFormFacts = {
  /** Null when it was never counted. */
  onShelf: number | null;
  quoted: number;
  invoiced: number;
  photos: { count: number; own: number };
};

/** Suggestions for the country of origin; any text is allowed. */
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

const two = "grid gap-4 sm:grid-cols-2";
const textLink =
  "text-[13px] font-medium text-primary underline-offset-2 hover:underline";

/** A few choices side by side, one of them picked. */
function Choices<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  className,
}: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; note?: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className={cn("grid gap-3 text-sm", className)}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:border-foreground/25",
              value === o.value && "border-primary/50 bg-primary/[0.04]",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="size-4 shrink-0 accent-primary"
            />
            <span className="min-w-0">
              <span className="block font-medium">{o.label}</span>
              {o.note ? (
                <span className="block text-[13px] text-muted-foreground">
                  {o.note}
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function ProductForm({
  product,
  options,
  warrantyMonths,
  photos,
  facts,
}: {
  /** Leave out to add one. */
  product?: ProductFormValues;
  options: ProductFormOptions;
  /** What a new one starts with. */
  warrantyMonths?: number;
  /** The photo manager, for a saved product. */
  photos?: ReactNode;
  facts?: ProductFormFacts;
}) {
  const uid = useId();
  const id = (field: string) => `${uid}-${field}`;
  const [v, setV] = useState(
    product ?? { ...blankProduct, warrantyMonths: `${warrantyMonths ?? ""}` },
  );
  // The model number as the name has it (null when it was taken out by hand), and which of
  // the two was just typed in
  const [namedModel, setNamedModel] = useState<string | null>(v.model);
  const [typed, setTyped] = useState<"name" | "model">();
  const [dirty, setDirty] = useState(false);
  const [ownSlug, setOwnSlug] = useState(Boolean(product));
  const [state, action, pending] = useActionState<ProductFormState, FormData>(
    saveProduct,
    {},
  );
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);

  // Category and brand lists grow when one is added from here
  const [opts, setOpts] = useState(options);
  const [adding, setAdding] = useState<"category" | "brand">();

  const [last, setLast] = useState(state);
  const [loaded, setLoaded] = useState(product?.updatedAt);
  // Changes when the lists have to start over with other rows
  const [round, setRound] = useState(0);
  if (state !== last) {
    setLast(state);
    if (state.ok)
      setV((p) => ({ ...p, updatedAt: state.updatedAt ?? p.updatedAt }));
    else setDirty(true);
  } else if (product && product.updatedAt !== loaded && !dirty && !pending) {
    // Saved here, or changed somewhere else since the page was opened: show what's stored.
    // With unsaved changes they stay, and saving tells about the other change.
    setLoaded(product.updatedAt);
    setV(product);
    setNamedModel(product.model);
    setRound(round + 1);
  }

  const set = (patch: Partial<ProductFormValues>) => {
    setV((p) => ({ ...p, ...patch }));
    setDirty(true);
  };

  /* The name is brand, model number, then what it is: each fills in from the other. */
  const brandName = (brandId: string) =>
    opts.brands.find((b) => b.id === brandId)?.name ?? "";
  const withName = (p: ProductFormValues, name: string): ProductFormValues => ({
    ...p,
    name,
    slug: ownSlug ? p.slug : toSlug(name),
  });
  const inOrder = (p: ProductFormValues): ProductFormValues => {
    const brand = brandName(p.brandId);
    const model = p.model.trim();
    if (typed === "model") {
      if (!model) return p;
      const old = namedModel ?? readName(p.name, [brand]).model;
      const main = mainName(p.name, brand, old);
      return withName(p, fullName(brand, model, mainName(main, "", model)));
    }
    const name = p.name.trim();
    if (typed !== "name" || !name) return p;
    if (model && `${name} `.startsWith(`${fullName(brand, model, "")} `))
      return p;
    const read = readName(
      name,
      opts.brands.map((b) => b.name),
    );
    // A model number that was taken out by hand stays out
    const next = namedModel === null && !model ? "" : read.model || model;
    return withName(
      {
        ...p,
        brandId:
          opts.brands.find((b) => b.name === read.brand)?.id ?? p.brandId,
        model: next,
      },
      orderName(name, read.brand || brand, next),
    );
  };
  const settle = () => {
    if (!typed) return;
    const next = inOrder(v);
    setV(next);
    setNamedModel(typed === "model" && !next.model.trim() ? null : next.model);
    setTyped(undefined);
  };
  const pickBrand = (brandId: string, name = brandName(brandId)) => {
    const main = mainName(v.name, brandName(v.brandId), "");
    set(
      withName({ ...v, brandId }, fullName(name, "", mainName(main, name, ""))),
    );
  };

  const submit = (status: ProductFormValues["status"]) => {
    // Enter saves without leaving the box first
    const next = { ...inOrder(v), status };
    setNamedModel(next.model);
    setTyped(undefined);
    setV(next);
    setDirty(false);
    startTransition(() => action(toFormData(next)));
  };

  const errors = state.fieldErrors ?? {};
  const text = (
    field: "model" | "sku" | "countryOfOrigin" | "name",
    label: string,
    max: number,
    extra: {
      hint?: ReactNode;
      list?: string;
      placeholder?: string;
      onChange?: (value: string) => void;
      onBlur?: () => void;
    } = {},
  ) => (
    <Field id={id(field)} label={label} error={errors[field]} hint={extra.hint}>
      <input
        id={id(field)}
        value={v[field]}
        maxLength={max}
        list={extra.list}
        placeholder={extra.placeholder}
        autoComplete="off"
        onChange={(e) =>
          extra.onChange
            ? extra.onChange(e.target.value)
            : set({ [field]: e.target.value })
        }
        onBlur={extra.onBlur}
        aria-invalid={Boolean(errors[field])}
        className={input}
      />
    </Field>
  );
  const longText = (
    field: "summary" | "description" | "features" | "includes" | "accessories",
    label: string,
    rows: number,
    hint: ReactNode,
    max?: number,
  ) => (
    <Field id={id(field)} label={label} error={errors[field]} hint={hint}>
      <textarea
        id={id(field)}
        rows={rows}
        value={v[field]}
        maxLength={max}
        onChange={(e) => set({ [field]: e.target.value })}
        aria-invalid={Boolean(errors[field])}
        className={area}
      />
    </Field>
  );

  const categoryAdded = (item: TaxonomyItem) => {
    const added = { id: item.id, name: item.name };
    setOpts((o) => ({
      ...o,
      categories: item.parentId
        ? o.categories.map((c) =>
            c.id === item.parentId
              ? { ...c, children: [...c.children, added] }
              : c,
          )
        : [...o.categories, { ...added, children: [] }],
    }));
    set({ categoryId: item.id });
    setAdding(undefined);
  };
  const brandAdded = (item: TaxonomyItem) => {
    setOpts((o) => ({
      ...o,
      brands: [...o.brands, { id: item.id, name: item.name }].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }));
    pickBrand(item.id, item.name);
    setAdding(undefined);
  };

  const parent = opts.categories.find(
    (c) =>
      c.id === v.categoryId || c.children.some((s) => s.id === v.categoryId),
  );
  const model = v.model.trim()
    ? ""
    : readName(v.name, [brandName(v.brandId)]).model;
  // Only worth saying once there's a brand or model to put in capitals
  const asShown = shownName(v.name.trim(), brandName(v.brandId), v.model);
  const shown = asShown === v.name.trim() ? "" : asShown;
  const fixed = v.priceMode === "FIXED";
  const off =
    fixed && v.price && v.compareAtPrice > v.price
      ? Math.round((1 - v.price / v.compareAtPrice) * 100)
      : 0;
  const missing = facts ? missingFrom(v, facts.photos) : [];
  // Not on the website yet: the second button puts it there
  const unpublished = product?.status !== "ACTIVE";

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // A new product gets its photos first; publishing it has its own button
        submit(product ? v.status : "DRAFT");
      }}
    >
      <FormLayout
        label="Price on the website"
        figure={
          !fixed ? "On request" : v.price ? formatPrice(v.price) : "Not set"
        }
        note={
          off
            ? `Was ${formatPrice(v.compareAtPrice)}, ${off}% off`
            : fixed
              ? null
              : "Customers ask you for a quotation"
        }
        rows={[
          product && { label: "Status", value: productStatusName[v.status] },
          { label: "Availability", value: stockStatusName[v.stockStatus] },
          facts && {
            label: "On the shelf",
            value: facts.onShelf === null ? "Not counted" : facts.onShelf,
          },
          facts && {
            label: "Quoted",
            value: facts.quoted ? plural(facts.quoted, "time") : "Never",
          },
          facts?.invoiced
            ? { label: "Invoiced", value: plural(facts.invoiced, "time") }
            : null,
        ]}
        extra={
          !facts ? (
            "Photos are added on the next page, after the first save."
          ) : (
            <StillMissing gaps={missing} id={id} />
          )
        }
        save={{
          label: !product
            ? "Save and add photos"
            : unpublished && v.status === "ACTIVE"
              ? "Save and publish"
              : "Save changes",
        }}
        second={
          !product || (unpublished && v.status !== "ACTIVE")
            ? { label: "Save and publish", onClick: () => submit("ACTIVE") }
            : undefined
        }
        state={state}
        pending={pending}
        dirty={dirty}
        saved={state.ok}
      >
        {photos ? (
          <div id={id("photos")} className="scroll-mt-24">
            {photos}
          </div>
        ) : null}

        <FormSection title="Product">
          <div className="grid gap-4">
            <div className={two}>
              <Field
                id={id("brandId")}
                label="Brand"
                error={errors.brandId}
                action={
                  <button
                    type="button"
                    onClick={() => setAdding("brand")}
                    className={textLink}
                  >
                    New brand
                  </button>
                }
              >
                <select
                  id={id("brandId")}
                  value={v.brandId}
                  onChange={(e) => pickBrand(e.target.value)}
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
              </Field>
              {text("model", "Model number", 100, {
                placeholder: "e.g. 117",
                hint: model ? (
                  <button
                    type="button"
                    onClick={() => {
                      const named = orderName(
                        v.name,
                        brandName(v.brandId),
                        model,
                      );
                      set(withName({ ...v, model }, named));
                      setNamedModel(model);
                    }}
                    className={textLink}
                  >
                    Use “{model}” from the name
                  </button>
                ) : (
                  "Printed on quotations with the brand."
                ),
                onChange: (value) => {
                  setTyped("model");
                  set({ model: value });
                },
                onBlur: settle,
              })}
            </div>
            {text("name", "Product name", 200, {
              placeholder: "e.g. Fluke 117 Digital Multimeter",
              hint: shown ? (
                <>
                  Shown as{" "}
                  <span className="font-medium text-foreground">{shown}</span>
                </>
              ) : (
                "Brand, model number, then what it is. Fill in the boxes above or type the whole name: one completes the other."
              ),
              onChange: (name) => {
                setTyped("name");
                set(ownSlug ? { name } : { name, slug: toSlug(name) });
              },
              onBlur: settle,
            })}
            <div className={two}>
              <Field
                id={id("categoryId")}
                label="Category"
                error={errors.categoryId}
                action={
                  <button
                    type="button"
                    onClick={() => setAdding("category")}
                    className={textLink}
                  >
                    New category
                  </button>
                }
              >
                <select
                  id={id("categoryId")}
                  value={v.categoryId}
                  onChange={(e) => set({ categoryId: e.target.value })}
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
              </Field>
              {text("countryOfOrigin", "Country of origin", 60, {
                list: id("origins"),
                hint: `Where this model is made. Quotations print “${DEFAULT_ORIGIN}” when it's empty.`,
              })}
              <datalist id={id("origins")}>
                {ORIGINS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <Field
                id={id("warrantyMonths")}
                label="Warranty (months)"
                error={errors.warrantyMonths}
                hint="For the website and the warranty certificate. Empty: certificates use your usual period."
              >
                <input
                  id={id("warrantyMonths")}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g. 12"
                  value={v.warrantyMonths}
                  onChange={(e) =>
                    set({
                      warrantyMonths: e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 3),
                    })
                  }
                  aria-invalid={Boolean(errors.warrantyMonths)}
                  className={input}
                />
              </Field>
              {text("sku", "SKU", 64, {
                hint: "Your own stock code, if you use one.",
              })}
            </div>
          </div>
        </FormSection>

        <FormSection title="Price and availability">
          <div className="grid gap-5">
            <Choices
              legend="Price"
              name={id("priceMode")}
              value={v.priceMode}
              onChange={(priceMode) => set({ priceMode })}
              className="sm:grid-cols-2"
              options={[
                {
                  value: "QUOTE",
                  label: "Price on request",
                  note: "Customers ask for a quotation",
                },
                {
                  value: "FIXED",
                  label: "Fixed price",
                  note: "Shown, and can be ordered online",
                },
              ]}
            />
            {fixed ? (
              <div className={two}>
                <Field
                  id={id("price")}
                  label="Price (৳)"
                  error={errors.price}
                  hint="In whole taka."
                >
                  <AmountInput
                    id={id("price")}
                    decimals={0}
                    max={100_000_000}
                    value={v.price}
                    onChange={(price) => set({ price })}
                    aria-invalid={Boolean(errors.price)}
                  />
                </Field>
                <Field
                  id={id("compareAtPrice")}
                  label="Old price (৳)"
                  error={errors.compareAtPrice}
                  hint={
                    off
                      ? `Shown crossed out, with ${off}% off.`
                      : "Optional. Shown crossed out next to the price."
                  }
                >
                  <AmountInput
                    id={id("compareAtPrice")}
                    decimals={0}
                    max={100_000_000}
                    value={v.compareAtPrice}
                    onChange={(compareAtPrice) => set({ compareAtPrice })}
                    aria-invalid={Boolean(errors.compareAtPrice)}
                  />
                </Field>
              </div>
            ) : null}
            <div className="space-y-2">
              <Choices
                legend="Availability on the website"
                name={id("stockStatus")}
                value={v.stockStatus}
                onChange={(stockStatus) => set({ stockStatus })}
                className="sm:grid-cols-3"
                options={stockStatuses.map((value) => ({
                  value,
                  label: stockStatusName[value],
                }))}
              />
              <p className="text-xs text-muted-foreground">
                You set this yourself; it doesn&apos;t follow the stock count.
                {product ? (
                  <>
                    {" "}
                    <Link
                      href={`/admin/stock/${product.id}`}
                      className="font-medium text-primary underline-offset-2 hover:underline"
                    >
                      Stock and serial numbers
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </FormSection>

        <FormSection title="Text on the product page">
          <div className="grid gap-4">
            {longText(
              "summary",
              "Summary",
              2,
              `One or two sentences, also shown by Google. ${v.summary.length} of ${LIMITS.summary} characters.`,
              LIMITS.summary,
            )}
            {longText(
              "features",
              "Highlights",
              4,
              "One per line. Bullets beside the photos, also printed on quotations. Empty: the website uses the first specifications.",
            )}
            {longText(
              "description",
              "Description",
              8,
              "Leave a blank line between paragraphs.",
              20_000,
            )}
          </div>
        </FormSection>

        <FormSection title="What comes with it">
          <div className={two}>
            {longText(
              "includes",
              "Includes",
              6,
              "One item per line. Also printed on quotations and delivery challans.",
            )}
            {longText(
              "accessories",
              "Optional accessories",
              6,
              "One item per line. Sold separately; only on the website.",
            )}
          </div>
        </FormSection>

        <div id={id("specs")} className="scroll-mt-24">
          <FormSection
            title="Specifications"
            description={
              v.specs.length ? plural(v.specs.length, "row") : undefined
            }
          >
            <SpecsEditor
              key={round}
              initial={v.specs}
              error={errors.specs}
              onChange={(specs) => set({ specs })}
            />
          </FormSection>
        </div>

        <FormSection
          title="Manuals and datasheets"
          description="Customers download them from the product page."
        >
          <DocumentsEditor
            key={round}
            initial={v.documents}
            error={errors.documents}
            onChange={(documents) => set({ documents })}
          />
        </FormSection>

        <FormSection title="On the website">
          <div className="grid gap-5">
            {product ? (
              <Choices
                legend="Status"
                name={id("status")}
                value={v.status}
                onChange={(status) => set({ status })}
                className="sm:grid-cols-3"
                options={[
                  {
                    value: "ACTIVE",
                    label: productStatusName.ACTIVE,
                    note: "Customers can see it",
                  },
                  {
                    value: "DRAFT",
                    label: productStatusName.DRAFT,
                    note: "Hidden, can be quoted",
                  },
                  {
                    value: "ARCHIVED",
                    label: productStatusName.ARCHIVED,
                    note: "Hidden, no longer sold",
                  },
                ]}
              />
            ) : null}
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={v.isFeatured}
                onChange={(e) => set({ isFeatured: e.target.checked })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Recommended product
                <span className="block text-xs text-muted-foreground">
                  Listed first in its category.
                </span>
              </span>
            </label>
            <Field
              id={id("slug")}
              label="Web address"
              error={errors.slug}
              hint={
                product
                  ? "Best left alone: links to the old address stop working."
                  : "Follows the name. Lowercase letters, numbers and dashes."
              }
            >
              <div className="flex">
                <span className="flex h-10 shrink-0 items-center rounded-l-lg border border-r-0 bg-muted/50 px-3 text-sm text-muted-foreground">
                  /product/
                </span>
                <input
                  id={id("slug")}
                  value={v.slug}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => {
                    setOwnSlug(true);
                    set({ slug: e.target.value });
                  }}
                  aria-invalid={Boolean(errors.slug)}
                  className={cn(input, "min-w-0 rounded-l-none")}
                />
              </div>
            </Field>
          </div>
        </FormSection>
      </FormLayout>

      {adding === "category" ? (
        <CategoryDialog
          parents={opts.categories.map(({ id, name }) => ({ id, name }))}
          // Suggests the main category already chosen
          parentId={parent?.id ?? null}
          onClose={() => setAdding(undefined)}
          onSaved={categoryAdded}
        />
      ) : null}
      {adding === "brand" ? (
        <BrandDialog
          onClose={() => setAdding(undefined)}
          onSaved={brandAdded}
        />
      ) : null}
    </form>
  );
}
