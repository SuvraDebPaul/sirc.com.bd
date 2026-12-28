// src/components/admin/taxonomy-forms.tsx
// Category, subcategory and brand dialogs, used on their own pages and from the product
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
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { categoryIconName } from "@/config/category-icons";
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
import { splitDescription } from "@/lib/catalog/copy";
import { plural } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { IconPicker } from "./icon-picker";
import { area, btn, danger, input, primary } from "./styles";
import { thumbUrl } from "./thumb";

/** Under the web address of something that's already on the website. */
const KEEP_ADDRESS = "Best left alone: links to the old address stop working.";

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
          Untick to hide it from the menus and filters. Nothing is deleted.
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
  /** Main categories a subcategory can go into. */
  parents: { id: string; name: string }[];
  /** For a new one: start inside this category (a subcategory). */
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
  // Kept together, the introduction first (see splitDescription)
  const [about, setAbout] = useState(() => {
    const { intro, guide } = splitDescription(category?.description);
    return { intro, guide: guide.join("\n\n") };
  });
  const description = [about.intro.replace(/\n\s*\n/g, "\n"), about.guide]
    .map((t) => t.trim())
    .filter(Boolean)
    .join("\n\n");
  const title = category
    ? `Edit ${category.parentId ? "subcategory" : "category"}`
    : startParent
      ? "New subcategory"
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
          hint={
            category
              ? KEEP_ADDRESS
              : `sirc.com.bd/category/${parent ? "…/" : ""}${f.slug || "…"}`
          }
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
              ? "It has subcategories, so it stays a main category."
              : parent
                ? "It's a subcategory of this one."
                : "Pick a category to make this one of its subcategories."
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
            <option value="">Nothing: it's a main category</option>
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
            hint="Shown in the website's menus and on the category's page."
          />
        )}
        <input type="hidden" name="description" value={description} />
        {parent ? null : (
          <>
            <Field
              id={`${uid}-intro`}
              label="Introduction"
              error={errors.description}
              hint="One or two sentences for the top of its page and for Google. Left empty, the website makes one from the products."
            >
              <textarea
                id={`${uid}-intro`}
                value={about.intro}
                onChange={(e) => setAbout({ ...about, intro: e.target.value })}
                rows={3}
                maxLength={500}
                className={area}
              />
            </Field>
            <Field
              id={`${uid}-guide`}
              label="Buying guide (optional)"
              hint="Shown under the products. Leave an empty line between paragraphs; start a line with ## for a heading."
            >
              <textarea
                id={`${uid}-guide`}
                value={about.guide}
                onChange={(e) => setAbout({ ...about, guide: e.target.value })}
                rows={5}
                maxLength={2450}
                className={area}
              />
            </Field>
          </>
        )}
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
        <Field
          id={`${uid}-name`}
          label="Name"
          error={errors.name}
          hint={
            caps(f.name) === f.name
              ? undefined
              : `In product names it shows as ${caps(f.name)}.`
          }
        >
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
          hint={brand ? KEEP_ADDRESS : `sirc.com.bd/brand/${f.slug || "…"}`}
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
  stocked,
  slides,
  onClose,
  onDeleted,
}: {
  kind: "category" | "subcategory" | "brand";
  item: { id: string; name: string };
  products: number;
  subcategories?: number;
  /** Its products with stock records: while there are any, it can't be deleted. */
  stocked: number;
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
      ? plural(subcategories, "subcategory", "subcategories")
      : null,
    products ? plural(products, "product") : null,
  ].filter(Boolean);

  if (stocked)
    return (
      <Dialog title={`${item.name} can't be deleted`} onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>
            Deleting it would delete its products too, and{" "}
            <strong>{plural(stocked, "product")}</strong>{" "}
            {stocked === 1 ? "has" : "have"} stock records. Hide it from the
            website instead: nothing is lost, and you can show it again later.
          </p>
          <div className="flex justify-end border-t pt-4">
            <button type="button" onClick={onClose} className={primary}>
              Close
            </button>
          </div>
        </div>
      </Dialog>
    );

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
                    They're taken off the model list of{" "}
                    {plural(slides, "home-page slide")}. The slide
                    {slides === 1 ? "" : "s"} stay.
                  </li>
                ) : null}
                <li>
                  Orders and leads keep the product names, so your sales history
                  stays complete.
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
