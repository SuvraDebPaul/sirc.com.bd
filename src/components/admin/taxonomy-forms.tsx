// src/components/admin/taxonomy-forms.tsx
// Category, sub-category and brand dialogs, used on their own pages and from the product
// form ("New category" / "New brand"), plus the delete confirmation.
"use client";

import {
  AlertTriangle,
  ImagePlus,
  Link2,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  CATEGORY_ICONS,
  categoryIconName,
  categoryIconNames,
} from "@/config/category-icons";
import { toSlug } from "@/config/site";
import {
  type DeleteResult,
  deleteBrand,
  deleteCategory,
  discardBrandLogos,
  getBrandLogoTicket,
  saveBrand,
  saveCategory,
  type TaxonomyFormState,
  type TaxonomyItem,
} from "@/lib/admin/taxonomy-actions";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { Dialog } from "./dialog";
import { thumbUrl } from "./thumb";

export const input =
  "h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:bg-muted disabled:text-muted-foreground";
export const btn =
  "inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted disabled:opacity-60";
export const primary =
  "inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60";
const danger =
  "inline-flex h-10 items-center gap-2 rounded-lg bg-destructive px-5 text-sm font-medium text-white hover:bg-destructive/90 disabled:opacity-50";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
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

/** Name plus a web address that follows the name until it's edited by hand. */
function useNameAndSlug(initial?: { name: string; slug: string }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const touched = useRef(Boolean(initial));
  return {
    name,
    slug,
    onName: (value: string) => {
      setName(value);
      if (!touched.current) setSlug(toSlug(value));
    },
    onSlug: (value: string) => {
      touched.current = true;
      setSlug(value);
    },
  };
}

/** Shared save handling: keep the typed values on errors, close when saved. */
function useSave(
  action: (
    prev: TaxonomyFormState,
    data: FormData,
  ) => Promise<TaxonomyFormState>,
  onSaved: (item: TaxonomyItem) => void,
) {
  const [state, formAction, pending] = useActionState(action, {});
  const done = useRef(false);
  useEffect(() => {
    if (state.ok && state.item && !done.current) {
      done.current = true;
      onSaved(state.item);
    }
  }, [state, onSaved]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };
  return { state, pending, onSubmit, errors: state.fieldErrors ?? {} };
}

function Actions({
  pending,
  error,
  label,
  onClose,
}: {
  pending: boolean;
  error?: string;
  label: string;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
      {error && !pending ? (
        <p role="alert" className="mr-auto text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={onClose} className={btn}>
        Cancel
      </button>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        {pending ? "Saving…" : label}
      </button>
    </div>
  );
}

function VisibleToggle({ defaultChecked }: { defaultChecked: boolean }) {
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
      <input
        type="checkbox"
        name="isActive"
        defaultChecked={defaultChecked}
        className="mt-0.5 size-4 accent-primary"
      />
      <span>
        <span className="block font-medium">Show on the website</span>
        <span className="text-muted-foreground">
          Untick to hide it from menus and filters without deleting anything.
        </span>
      </span>
    </label>
  );
}

/* ------------------------------------------------------------- category */

export type CategoryValues = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  isActive: boolean;
  parentId: string | null;
  hasChildren: boolean;
};

export function CategoryDialog({
  category,
  parents,
  parentId,
  onClose,
  onSaved,
}: {
  /** Omit to add one. */
  category?: CategoryValues;
  /** Top-level categories a sub-category can go into. */
  parents: { id: string; name: string }[];
  /** For a new one: start inside this category (a sub-category). */
  parentId?: string | null;
  onClose: () => void;
  onSaved: (item: TaxonomyItem) => void;
}) {
  const uid = useId();
  const f = useNameAndSlug(category);
  const { state, pending, onSubmit, errors } = useSave(saveCategory, onSaved);
  const startParent = category ? category.parentId : (parentId ?? null);
  const parentName = parents.find((p) => p.id === startParent)?.name;
  const [parent, setParent] = useState(startParent ?? "");
  const title = category
    ? `Edit ${category.parentId ? "sub-category" : "category"}`
    : startParent
      ? "New sub-category"
      : "New category";

  return (
    <Dialog
      title={title}
      description={!category && parentName ? `Inside ${parentName}` : undefined}
      onClose={onClose}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        {category ? (
          <input type="hidden" name="id" value={category.id} />
        ) : null}
        <Field id={`${uid}-name`} label="Name" error={errors.name}>
          <input
            id={`${uid}-name`}
            name="name"
            value={f.name}
            onChange={(e) => f.onName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            className={input}
          />
        </Field>
        <Field
          id={`${uid}-slug`}
          label="Web address"
          error={errors.slug}
          hint={`/category/${startParent ? "…/" : ""}${f.slug || "…"}`}
        >
          <input
            id={`${uid}-slug`}
            name="slug"
            value={f.slug}
            onChange={(e) => f.onSlug(e.target.value)}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.slug)}
            className={input}
          />
        </Field>
        <Field
          id={`${uid}-parent`}
          label="Sits inside"
          error={errors.parentId}
          hint={
            category?.hasChildren
              ? "It has sub-categories, so it stays top-level."
              : "Leave as top-level, or pick a category to make this a sub-category."
          }
        >
          <select
            id={`${uid}-parent`}
            name="parentId"
            value={parent}
            onChange={(e) => setParent(e.target.value)}
            disabled={category?.hasChildren}
            aria-invalid={Boolean(errors.parentId)}
            className={input}
          >
            <option value="">Nothing (top-level category)</option>
            {parents
              .filter((p) => p.id !== category?.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Field>
        {parent ? null : (
          <IconPicker
            label={`${uid}-icon`}
            initial={categoryIconName(f.slug, category?.icon)}
            error={errors.icon}
          />
        )}
        <Field
          id={`${uid}-description`}
          label="Description (optional)"
          error={errors.description}
          hint="One or two sentences for the category page and search engines."
        >
          <textarea
            id={`${uid}-description`}
            name="description"
            defaultValue={category?.description ?? ""}
            rows={3}
            maxLength={500}
            className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
          />
        </Field>
        <VisibleToggle defaultChecked={category?.isActive ?? true} />
        <Actions
          pending={pending}
          error={state.error}
          label={category ? "Save changes" : "Add"}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- brand */

export type BrandValues = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
};

export function BrandDialog({
  brand,
  onClose,
  onSaved,
}: {
  brand?: BrandValues;
  onClose: () => void;
  onSaved: (item: TaxonomyItem) => void;
}) {
  const uid = useId();
  const f = useNameAndSlug(brand);
  const [logo, setLogo] = useState(brand?.logoUrl ?? "");
  // Files uploaded in this dialog: the ones not kept are deleted again
  const uploaded = useRef<string[]>([]);
  const tidy = (keep: string) => {
    const unused = uploaded.current.filter((u) => u !== keep);
    uploaded.current = [];
    if (unused.length) void discardBrandLogos(unused);
  };
  const { state, pending, onSubmit, errors } = useSave(saveBrand, (item) => {
    tidy(logo);
    onSaved(item);
  });
  const cancel = () => {
    tidy("");
    onClose();
  };

  return (
    <Dialog title={brand ? "Edit brand" : "New brand"} onClose={cancel}>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        {brand ? <input type="hidden" name="id" value={brand.id} /> : null}
        <Field id={`${uid}-name`} label="Name" error={errors.name}>
          <input
            id={`${uid}-name`}
            name="name"
            value={f.name}
            onChange={(e) => f.onName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            className={input}
          />
        </Field>
        <Field
          id={`${uid}-slug`}
          label="Web address"
          error={errors.slug}
          hint={`/brand/${f.slug || "…"}`}
        >
          <input
            id={`${uid}-slug`}
            name="slug"
            value={f.slug}
            onChange={(e) => f.onSlug(e.target.value)}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.slug)}
            className={input}
          />
        </Field>
        <LogoField
          id={`${uid}-logo`}
          name={f.name}
          value={logo}
          error={errors.logoUrl}
          onChange={setLogo}
          onUploaded={(url) => uploaded.current.push(url)}
        />
        <VisibleToggle defaultChecked={brand?.isActive ?? true} />
        <Actions
          pending={pending}
          error={state.error}
          label={brand ? "Save changes" : "Add"}
          onClose={cancel}
        />
      </form>
    </Dialog>
  );
}

/* ---------------------------------------------------------- icon picker */

function IconPicker({
  label,
  initial,
  error,
}: {
  label: string;
  initial: string | null;
  error?: string;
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
        <p className="text-xs text-muted-foreground">
          Shown in the menus and on the category page. Auto keeps the built-in
          icon, or a generic box for new categories.
        </p>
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

/* ------------------------------------------------------------ logo field */

function LogoField({
  id,
  name,
  value,
  error,
  onChange,
  onUploaded,
}: {
  id: string;
  /** The brand name, used to name the uploaded file. */
  name: string;
  value: string;
  error?: string;
  onChange: (url: string) => void;
  onUploaded: (url: string) => void;
}) {
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const use = (url: string) => {
    setBroken(false);
    setUploadError(null);
    onChange(url);
  };

  const upload = (file: File) =>
    start(async () => {
      setUploadError(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        const ticket = await getBrandLogoTicket(name);
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        onUploaded(res.secure_url);
        use(res.secure_url);
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });

  const applyLink = () => {
    if (!link.trim()) return;
    use(link.trim());
    setLink("");
  };

  const message = uploadError ?? error ?? status;
  return (
    <div className="space-y-1.5">
      <span id={id} className="block text-sm font-medium">
        Logo (optional)
      </span>
      <input type="hidden" name="logoUrl" value={value} />
      <div className="flex items-center gap-3">
        <span className="grid h-16 w-32 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white p-2">
          {value && !broken ? (
            // biome-ignore lint/performance/noImgElement: admin preview of any image source
            <img
              src={thumbUrl(value, 256)}
              alt="Logo preview"
              onError={() => setBroken(true)}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <span className="px-2 text-center text-xs text-muted-foreground">
              {broken ? "Can't load this image" : "No logo"}
            </span>
          )}
        </span>
        <span className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/avif"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <button
            type="button"
            aria-describedby={id}
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className={btn}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="size-4" aria-hidden="true" />
            )}
            {value ? "Replace" : "Upload"}
          </button>
          {value ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => use("")}
              className={btn}
            >
              <X className="size-4" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </span>
      </div>
      <span className="flex gap-2">
        <input
          type="url"
          aria-label="Logo link"
          placeholder="…or paste a link (https://)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyLink();
            }
          }}
          className={cn(input, "h-9 min-w-0 flex-1")}
        />
        <button
          type="button"
          disabled={!link.trim()}
          onClick={applyLink}
          className={btn}
        >
          <Link2 className="size-4" aria-hidden="true" />
          Use
        </button>
      </span>
      <p
        role={uploadError || error ? "alert" : "status"}
        className={cn(
          "text-xs",
          uploadError || error
            ? "text-sm text-destructive"
            : "text-muted-foreground",
        )}
      >
        {message ??
          "A PNG or WebP with a transparent background works best (about 400 px wide). Shown on the brand page and in the menu."}
      </p>
    </div>
  );
}

/* --------------------------------------------------------------- delete */

export function DeleteDialog({
  kind,
  item,
  products,
  subcategories = 0,
  slides,
  onClose,
  onDeleted,
}: {
  kind: "category" | "sub-category" | "brand";
  item: { id: string; name: string };
  products: number;
  subcategories?: number;
  slides: number;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const uid = useId();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const matches = norm(typed) === norm(item.name);

  const remove = () =>
    start(async () => {
      setError(null);
      const res: DeleteResult =
        kind === "brand"
          ? await deleteBrand(item.id, typed)
          : await deleteCategory(item.id, typed);
      if (res.error) setError(res.error);
      else
        onDeleted(
          `Deleted ${item.name}${res.products ? ` and ${plural(res.products, "product")}` : ""}.`,
        );
    });

  const takes = [
    subcategories
      ? plural(subcategories, "sub-category", "sub-categories")
      : null,
    products ? plural(products, "product") : null,
  ].filter(Boolean);

  return (
    <Dialog title={`Delete ${kind}`} onClose={onClose}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (matches) remove();
        }}
        className="space-y-4"
      >
        <div className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertTriangle
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div className="space-y-2">
            <p>
              This permanently deletes <strong>{item.name}</strong>
              {takes.length ? (
                <>
                  {" "}
                  and <strong>{takes.join(" and ")}</strong> in it
                </>
              ) : null}
              .
            </p>
            {products ? (
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Their photos, details and history are deleted.</li>
                {slides ? (
                  <li>
                    {plural(slides, "home-page slide")} showing them{" "}
                    {slides === 1 ? "is" : "are"} removed.
                  </li>
                ) : null}
                <li>
                  Orders and quotation requests keep the product names, so your
                  sales history stays complete.
                </li>
              </ul>
            ) : (
              <p className="text-muted-foreground">No products use it.</p>
            )}
            <p className="font-medium">This can't be undone.</p>
          </div>
        </div>
        <Field
          id={`${uid}-confirm`}
          label={`Type “${item.name}” to confirm`}
          error={error ?? undefined}
        >
          <input
            id={`${uid}-confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className={input}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!matches || pending}
            className={danger}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            {pending
              ? "Deleting…"
              : products
                ? `Delete ${kind} and ${plural(products, "product")}`
                : `Delete ${kind}`}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
