// src/components/admin/featured-form.tsx
// Add / edit one home-page slide: which product, its tagline, price range, cut-out image
// and up to six highlight tiles.
"use client";

import {
  Check,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Search,
  TriangleAlert,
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
  type FeaturedFormState,
  getHeroUploadTicket,
  type PickerProduct,
  saveFeatured,
  searchProductsForSlide,
} from "@/lib/admin/featured-actions";
import { productStatusName } from "@/lib/admin/labels";
import { formatPriceRange } from "@/lib/catalog/format";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { thumbUrl } from "./thumb";

type Row = { label: string; value: string };

export type FeaturedFormValues = {
  id: string;
  position: number;
  active: boolean;
  priceMin: number;
  priceMax: number | null;
  tagline: string;
  heroImage: string;
  calibrationIncluded: boolean;
  highlights: Row[];
  updatedAt: string;
  product: {
    id: string;
    name: string;
    brand: string | null;
    status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  };
  /** What the slide shows when no highlights are picked. */
  autoHighlights: Row[];
};

const input =
  "h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";
const btn =
  "inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted disabled:opacity-60";

export function FeaturedForm({
  slide,
  uploadsEnabled,
}: {
  slide?: FeaturedFormValues;
  uploadsEnabled: boolean;
}) {
  const [state, formAction, pending] = useActionState<
    FeaturedFormState,
    FormData
  >(saveFeatured, {});
  const [dirty, setDirty] = useState(false);
  const [priceMin, setPriceMin] = useState(String(slide?.priceMin ?? ""));
  const [priceMax, setPriceMax] = useState(String(slide?.priceMax ?? ""));
  const [tagline, setTagline] = useState(slide?.tagline ?? "");
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;
  // A field error disappears once that field is changed, until the next save
  const [cleared, setCleared] = useState<string[]>([]);
  const errors = Object.fromEntries(
    Object.entries(state.fieldErrors ?? {}).filter(
      ([k]) => !cleared.includes(k),
    ),
  );
  const clear = (key: string) => {
    setDirty(true);
    setCleared((c) => (c.includes(key) ? c : [...c, key]));
  };

  useEffect(() => {
    setCleared([]);
    if (state.ok) setDirty(false);
  }, [state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) document.getElementById(`${uid}-${first}`)?.focus();
  }, [state, uid]);

  const num = (v: string) => Number(v.replace(/[,৳\s]/g, ""));
  const preview =
    num(priceMin) > 0
      ? formatPriceRange(num(priceMin), num(priceMax) || null)
      : null;

  return (
    <form
      noValidate
      onChange={() => setDirty(true)}
      // Submit manually so React doesn't clear the form when the server sends back errors
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      {slide ? (
        <>
          <input type="hidden" name="id" value={slide.id} />
          <input
            type="hidden"
            name="updatedAt"
            value={state.updatedAt ?? slide.updatedAt}
          />
        </>
      ) : null}

      <div className="min-w-0 space-y-6">
        <Section title="Product">
          <ProductPicker
            id={fid("productId")}
            initial={slide?.product ?? null}
            error={errors.productId}
            onPick={() => clear("productId")}
          />
        </Section>

        <Section title="Slide text">
          <Field
            id={fid("tagline")}
            label="Tagline"
            error={errors.tagline}
            hint={`Short line above the name, e.g. “5 kV insulation testing · Cash on delivery”. ${tagline.length}/80`}
          >
            <input
              id={fid("tagline")}
              name="tagline"
              value={tagline}
              onChange={(e) => {
                setTagline(e.target.value);
                clear("tagline");
              }}
              maxLength={80}
              aria-invalid={Boolean(errors.tagline)}
              className={input}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={fid("priceMin")}
              label="Price from (৳)"
              error={errors.priceMin}
            >
              <input
                id={fid("priceMin")}
                name="priceMin"
                inputMode="numeric"
                value={priceMin}
                onChange={(e) => {
                  setPriceMin(e.target.value);
                  clear("priceMin");
                }}
                aria-invalid={Boolean(errors.priceMin)}
                className={input}
              />
            </Field>
            <Field
              id={fid("priceMax")}
              label="Price to (৳)"
              error={errors.priceMax}
              hint="Leave empty to show a single price."
            >
              <input
                id={fid("priceMax")}
                name="priceMax"
                inputMode="numeric"
                value={priceMax}
                onChange={(e) => {
                  setPriceMax(e.target.value);
                  clear("priceMax");
                }}
                aria-invalid={Boolean(errors.priceMax)}
                className={input}
              />
            </Field>
          </div>
          {preview ? (
            <p className="text-sm text-muted-foreground">
              Shown as{" "}
              <span className="font-medium text-foreground">{preview}</span>
            </p>
          ) : null}
        </Section>

        <Section title="Highlights">
          <HighlightsEditor
            id={fid("highlights")}
            initial={slide?.highlights ?? []}
            auto={slide?.autoHighlights ?? []}
            error={errors.highlights}
            onEdit={() => setDirty(true)}
          />
        </Section>
      </div>

      <div className="space-y-6">
        <Section title="Slide image">
          <HeroImageField
            id={fid("heroImage")}
            initial={slide?.heroImage ?? ""}
            uploadsEnabled={uploadsEnabled}
            error={errors.heroImage}
            onChange={() => clear("heroImage")}
          />
        </Section>

        <Section title="Options">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="active"
              defaultChecked={slide?.active ?? true}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="block font-medium">Show in the slider</span>
              <span className="text-muted-foreground">
                Untick to keep the slide but hide it.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="calibrationIncluded"
              defaultChecked={slide?.calibrationIncluded}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="block font-medium">
                Calibration certificate included
              </span>
              <span className="text-muted-foreground">
                Adds a badge to the slide.
              </span>
            </span>
          </label>
        </Section>
      </div>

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
          {slide ? "Save slide" : "Add to slider"}
        </button>
      </div>
    </form>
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
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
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

type Picked = {
  id: string;
  name: string;
  brand: string | null;
  status: string;
};

function ProductPicker({
  id,
  initial,
  error,
  onPick,
}: {
  id: string;
  initial: Picked | null;
  error?: string;
  onPick: () => void;
}) {
  const [picked, setPicked] = useState<Picked | null>(initial);
  const [open, setOpen] = useState(!initial);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickerProduct[]>([]);
  const [searching, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);

  // "Change product": put the cursor straight in the search box
  useEffect(() => {
    if (open && picked) searchRef.current?.focus();
  }, [open, picked]);

  const search = (term: string) => {
    setQ(term);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      start(async () => setResults(await searchProductsForSlide(term)));
    }, 250);
  };

  return (
    <div className="space-y-3">
      <input type="hidden" name="productId" value={picked?.id ?? ""} />
      {picked && !open ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
          <div className="min-w-0">
            <p className="font-medium">{picked.name}</p>
            <p className="text-xs text-muted-foreground">
              {[picked.brand, productStatusName[picked.status as "ACTIVE"]]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button
            type="button"
            id={id}
            onClick={() => setOpen(true)}
            className={btn}
          >
            Change product
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              id={id}
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Search by name, model or SKU"
              aria-label="Search products"
              aria-invalid={Boolean(error)}
              autoComplete="off"
              className={cn(input, "pl-9")}
            />
            {searching ? (
              <Loader2
                className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : null}
          </div>
          {results.length ? (
            <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={r.featured && r.id !== initial?.id}
                    onClick={() => {
                      setPicked(r);
                      setOpen(false);
                      setQ("");
                      setResults([]);
                      onPick();
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {r.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {r.brand ?? "No brand"}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {r.featured && r.id !== initial?.id
                        ? "Already in slider"
                        : productStatusName[r.status as "ACTIVE"]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : q.trim().length >= 2 && !searching ? (
            <p className="text-sm text-muted-foreground">No products found.</p>
          ) : null}
          {picked ? (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Keep {picked.name}
            </button>
          ) : null}
        </div>
      )}
      {picked && picked.status !== "ACTIVE" ? (
        <p className="flex gap-2 text-sm text-amber-700">
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          This product isn’t published, so the slide stays hidden until it is.
        </p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function HeroImageField({
  id,
  initial,
  uploadsEnabled,
  error,
  onChange,
}: {
  id: string;
  initial: string;
  uploadsEnabled: boolean;
  error?: string;
  onChange: () => void;
}) {
  const [url, setUrl] = useState(initial);
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const use = (next: string) => {
    setUrl(next);
    setBroken(false);
    onChange();
  };

  const upload = (file: File) =>
    start(async () => {
      setUploadError(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        // Name the file after the slide's product, if one is picked
        const picked = fileRef.current?.form?.elements.namedItem("productId");
        const ticket = await getHeroUploadTicket(
          picked instanceof HTMLInputElement && picked.value
            ? picked.value
            : undefined,
        );
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        use(res.secure_url);
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "Upload failed.");
      }
      setStatus(null);
    });

  return (
    <div className="space-y-3">
      <input type="hidden" name="heroImage" value={url} />
      <div className="relative grid aspect-[3/2] place-items-center overflow-hidden rounded-xl border bg-linear-to-b from-muted/60 to-background">
        {url && !broken ? (
          // biome-ignore lint/performance/noImgElement: admin preview of any image source
          <img
            src={thumbUrl(url, 720)}
            alt="Slide preview"
            onError={() => setBroken(true)}
            className="size-full object-contain p-3 drop-shadow-[0_12px_10px_rgba(0,0,0,0.18)]"
          />
        ) : (
          <span className="px-6 text-center text-sm text-muted-foreground">
            {broken ? "This image can't be loaded." : "No image yet"}
          </span>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/avif,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <button
        type="button"
        id={id}
        disabled={!uploadsEnabled || busy}
        onClick={() => fileRef.current?.click()}
        className={cn(btn, "w-full justify-center")}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <ImagePlus className="size-4" aria-hidden="true" />
        )}
        {url ? "Replace image" : "Upload image"}
      </button>
      <span className="flex gap-2">
        <input
          type="url"
          aria-label="Image link"
          placeholder="…or paste a link (https://)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (link.trim()) {
                use(link.trim());
                setLink("");
              }
            }
          }}
          className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring"
        />
        <button
          type="button"
          disabled={!link.trim()}
          onClick={() => {
            use(link.trim());
            setLink("");
          }}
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
        {uploadError ??
          error ??
          status ??
          (uploadsEnabled
            ? "Best: the product alone on a transparent background (PNG or WebP), about 1200 × 800."
            : "Uploading isn't set up yet (Cloudinary keys missing). You can paste a link meanwhile.")}
      </p>
    </div>
  );
}

function HighlightsEditor({
  id,
  initial,
  auto,
  error,
  onEdit,
}: {
  id: string;
  initial: Row[];
  auto: Row[];
  error?: string;
  onEdit: () => void;
}) {
  const next = useRef(0);
  const [rows, setRows] = useState(() =>
    initial.map((r) => ({ ...r, key: next.current++ })),
  );
  const focusKey = useRef(-1);
  const json = JSON.stringify(
    rows
      .map(({ label, value }) => ({ label: label.trim(), value: value.trim() }))
      .filter((r) => r.label || r.value),
  );
  const update = (key: number, patch: Partial<Row>) => {
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
    onEdit();
  };

  return (
    <div className="space-y-3">
      <input type="hidden" name="highlights" value={json} />
      <p className="text-xs text-muted-foreground">
        Up to 6 short facts shown as tiles, e.g. “Test voltage · 250 V – 5 kV”.
        Keep each under 40 characters.
      </p>
      {rows.length ? (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                id={i === 0 ? id : undefined}
                ref={(el) => {
                  // Put the cursor in a row just added
                  if (el && r.key === focusKey.current) {
                    el.focus();
                    focusKey.current = -1;
                  }
                }}
                aria-label={`Highlight ${i + 1} label`}
                placeholder="Label"
                value={r.label}
                maxLength={40}
                onChange={(e) => update(r.key, { label: e.target.value })}
                className={cn(input, "sm:w-48 sm:shrink-0")}
              />
              <input
                aria-label={`Highlight ${i + 1} value`}
                placeholder="Value"
                value={r.value}
                maxLength={40}
                onChange={(e) => update(r.key, { value: e.target.value })}
                className={cn(input, "min-w-0 flex-1")}
              />
              <button
                type="button"
                aria-label="Remove"
                onClick={() => {
                  setRows((all) => all.filter((x) => x.key !== r.key));
                  onEdit();
                }}
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className="rounded-lg border border-dashed p-3 text-sm">
          <p className="text-muted-foreground">
            None picked: the slide uses the product’s specifications
            {auto.length
              ? ":"
              : ". This product has none yet, so add some here."}
          </p>
          {auto.length ? (
            <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {auto.map((a) => (
                <li key={a.label} className="truncate">
                  <span className="text-muted-foreground">{a.label}:</span>{" "}
                  {a.value}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
      <button
        type="button"
        id={rows.length ? undefined : id}
        disabled={rows.length >= 6}
        onClick={() => {
          const key = next.current++;
          focusKey.current = key;
          setRows((r) => [...r, { label: "", value: "", key }]);
          onEdit();
        }}
        className={btn}
      >
        <Plus className="size-4" aria-hidden="true" />
        Add highlight
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
