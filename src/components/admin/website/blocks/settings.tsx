// src/components/admin/website/blocks/settings.tsx
// The settings of the block that's being worked on. Every change shows in the text at once.
"use client";

import { useEditorState } from "@tiptap/react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import { AreaField, TextField } from "@/components/admin/shared/forms/fields";
import {
  ImageButton,
  UploadNote,
  useImageUpload,
} from "@/components/admin/shared/forms/image-upload";
import { movedTo, PhotoGrid } from "@/components/admin/shared/forms/photo-grid";
import { usePhotoUploads } from "@/components/admin/shared/forms/photo-uploads";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import { SearchPicker } from "@/components/admin/shared/forms/search-picker";
import { lineAction } from "@/components/admin/shared/lists/list-line";
import { btn } from "@/components/admin/shared/styles";
import { noticeLook } from "@/components/content/blocks/look";
import {
  findProducts,
  type ProductHit,
} from "@/lib/admin/website/block-actions";
import {
  type BlockAttrs,
  type BlockType,
  blockAttrs,
  MAX_PHOTOS,
  type SPACES,
  youtubeId,
} from "@/lib/content/blocks";
import type { GalleryPhoto } from "@/lib/content/photos";
import { isSafeHref } from "@/lib/content/safe-urls";
import type { GetTicket } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { BLOCK_NAMES } from "./names";
import { TableSettings } from "./table-settings";
import {
  addQuestion,
  type Found,
  follow,
  moveBlock,
  questionsAt,
  removeBlock,
  selectBlock,
  setBlock,
  setLayout,
} from "./tree";
import { useProducts } from "./use-products";

export type Uploads = {
  getTicket: GetTicket;
  /** Called with each photo, so one that isn't used after all is deleted. */
  uploaded: (url: string) => void;
};
type Props = { editor: Editor; found: Found; uploads: Uploads };

/** `blocks` are the ones around the cursor (blocksAt), from the outside in. */
export function BlockSettings({
  editor,
  blocks,
  uploads,
}: {
  editor: Editor;
  blocks: Found[];
  uploads: Uploads;
}) {
  const found = blocks.at(-1);
  if (!found)
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Click a photo, table or another block in the article to change it. Add
        one with the + beside the text.
      </p>
    );
  const Settings = SETTINGS[found.type];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only keeps Enter in a box from saving the article
    <div
      className="space-y-5"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
    >
      <div>
        {blocks.length > 1 ? (
          <p className="mb-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
            In
            {blocks.slice(0, -1).map((b) => (
              <button
                key={b.pos}
                type="button"
                onClick={() => selectBlock(editor, b.pos)}
                className="rounded font-medium text-primary outline-none after:text-muted-foreground after:content-[',_'] last:after:content-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                {BLOCK_NAMES[b.type]}
              </button>
            ))}
          </p>
        ) : null}
        <h3 className="font-heading text-lg font-semibold">
          {BLOCK_NAMES[found.type]}
        </h3>
      </div>
      {/* Another block of the same kind starts with its own boxes */}
      <Settings
        key={`${found.type}@${found.pos}`}
        {...{ editor, found, uploads }}
      />
    </div>
  );
}

const SETTINGS: Record<string, (props: Props) => ReactNode> = {
  image: PhotoSettings,
  gallery: GallerySettings,
  video: VideoSettings,
  columns: ColumnsSettings,
  section: SectionSettings,
  space: SpaceSettings,
  table: TableSettings,
  button: ButtonSettings,
  notice: NoticeSettings,
  faq: FaqSettings,
  product: ProductSettings,
  quotation: QuotationSettings,
};

/** What a block stores now, and how to change it. */
function useStored<T extends BlockType>(type: T, { editor, found }: Props) {
  const id = useId();
  return {
    id: (field: string) => `${id}-${field}`,
    v: blockAttrs(type, found.attrs),
    set: (change: Partial<BlockAttrs<T>>) =>
      setBlock(editor, found.pos, change),
  };
}

/* ------------------------------------------------------------ small parts */

/** One of a few, as buttons beside each other. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; picture?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div
        className={cn(
          "grid gap-2",
          options.length === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-9 flex-col items-center justify-center gap-1.5 rounded-lg border bg-background px-2 py-1.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/15",
              o.value === value &&
                "border-primary/50 text-primary ring-2 ring-primary/15 hover:border-primary/50 hover:text-primary",
            )}
          >
            {o.picture}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Bars as wide as the columns. */
const Bars = ({ widths }: { widths: number[] }) => (
  <span aria-hidden="true" className="flex h-6 w-full gap-1">
    {widths.map((w, i) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed picture
        key={i}
        className="rounded-sm bg-current opacity-25"
        style={{ flexGrow: w, flexBasis: 0 }}
      />
    ))}
  </span>
);

const Swatch = ({ className }: { className: string }) => (
  <span
    aria-hidden="true"
    className={cn("h-6 w-full rounded-sm border", className)}
  />
);

/* ----------------------------------------------------------------- photos */

function PhotoSettings({ editor, found, uploads }: Props) {
  const id = useId();
  const set = (change: object) => setBlock(editor, found.pos, change);
  const text = (key: string) => String(found.attrs[key] ?? "");
  const block = useRef<ReturnType<typeof follow>>(null);
  const image = useImageUpload(uploads.getTicket, (url) => {
    uploads.uploaded(url);
    const pos = block.current?.pos ?? null;
    if (pos !== null) setBlock(editor, pos, { src: url });
    block.current?.stop();
  });
  return (
    <>
      <TextField
        id={`${id}-alt`}
        label="What's in the photo"
        hint="For Google, and for people who can't see it."
        value={text("alt")}
        maxLength={200}
        onText={(alt) => set({ alt })}
      />
      <TextField
        id={`${id}-title`}
        label="Caption"
        hint="Under the photo. Leave empty for none."
        value={text("title")}
        maxLength={200}
        onText={(title) => set({ title })}
      />
      <Choice
        label="Size"
        value={text("size") || "full"}
        options={[
          { value: "full", label: "Full" },
          { value: "medium", label: "Medium" },
          { value: "small", label: "Small" },
        ]}
        onChange={(size) => set({ size })}
      />
      <div className="space-y-1.5">
        <ImageButton
          busy={image.busy}
          icon={ImagePlus}
          onFile={(file) => {
            block.current?.stop();
            block.current = follow(editor, found.pos);
            image.upload(file);
          }}
        >
          Replace photo
        </ImageButton>
        <UploadNote error={image.error} status={image.status}>
          The old one is deleted when you save.
        </UploadNote>
      </div>
    </>
  );
}

function GallerySettings(props: Props) {
  const { editor, found, uploads } = props;
  const { v, set } = useStored("gallery", props);
  const files = usePhotoUploads(uploads.getTicket, {
    max: MAX_PHOTOS,
    what: "a gallery",
  });
  // Captions as they're typed, with the spaces between words
  const typed = (found.attrs.photos ?? []) as GalleryPhoto[];
  const photos = typed.map((p) => ({
    key: p.url,
    url: p.url,
    text: p.caption,
  }));
  const change = (next: typeof photos) =>
    set({ photos: next.map((p) => ({ url: p.url, caption: p.text })) });
  const withPhoto = (list: GalleryPhoto[], url: string) =>
    list.length >= MAX_PHOTOS || list.some((p) => p.url === url)
      ? list
      : [...list, { url, caption: "" }];
  return (
    <>
      <PhotoGrid
        wide
        narrow
        photos={photos}
        max={MAX_PHOTOS}
        words={{
          first: "First",
          makeFirst: "Make first",
          text: "caption",
          placeholder: "Caption",
          remove: "Remove photo",
        }}
        textMax={160}
        busy={files.busy}
        progress={files.progress}
        error={files.problem}
        hint="A photo you remove is deleted when you save."
        linkedNote="can disappear there"
        onFiles={(chosen) => {
          const block = follow(editor, found.pos);
          files.upload(
            chosen,
            photos.length,
            (url) => {
              uploads.uploaded(url);
              if (block.pos === null) return;
              const now = editor.state.doc.nodeAt(block.pos)?.attrs.photos;
              setBlock(editor, block.pos, { photos: withPhoto(now, url) });
            },
            block.stop,
          );
        }}
        onLink={(url, done) => {
          if (!files.linkWorks(url)) return;
          set({ photos: withPhoto(typed, url) });
          done();
        }}
        onMove={(from, to) => change(movedTo(photos, from, to))}
        onText={(key, text) =>
          change(photos.map((p) => (p.key === key ? { ...p, text } : p)))
        }
        onRemove={(i) => change(photos.filter((_, n) => n !== i))}
      />
      <Choice
        label="Beside each other on a computer"
        value={v.across}
        options={[
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "4", label: "4" },
        ]}
        onChange={(across) => set({ across })}
      />
    </>
  );
}

function VideoSettings(props: Props) {
  const { v, id, set } = useStored("video", props);
  const [link, setLink] = useState(
    v.id ? `https://www.youtube.com/watch?v=${v.id}` : "",
  );
  return (
    <>
      <TextField
        id={id("link")}
        label="YouTube link"
        placeholder="https://www.youtube.com/watch?v=…"
        value={link}
        error={
          link.trim() && !v.id
            ? "This isn't a link to a YouTube video"
            : undefined
        }
        hint="Copy it from the browser or from YouTube's Share button."
        autoFocus={!v.id}
        onText={(text) => {
          setLink(text);
          set({ id: youtubeId(text) });
        }}
      />
      <TextField
        id={id("title")}
        label="What it shows"
        hint="Under the video, and read out to people who can't see it."
        value={v.title}
        maxLength={160}
        onText={(title) => set({ title })}
      />
    </>
  );
}

/* ----------------------------------------------------------------- layout */

function ColumnsSettings(props: Props) {
  const { v, set } = useStored("columns", props);
  return (
    <>
      <Choice
        label="Layout"
        value={v.layout}
        options={[
          {
            value: "1-1",
            label: "Two equal",
            picture: <Bars widths={[1, 1]} />,
          },
          {
            value: "1-1-1",
            label: "Three",
            picture: <Bars widths={[1, 1, 1]} />,
          },
          {
            value: "1-2",
            label: "Wide right",
            picture: <Bars widths={[1, 2]} />,
          },
          {
            value: "2-1",
            label: "Wide left",
            picture: <Bars widths={[2, 1]} />,
          },
        ]}
        onChange={(layout) => setLayout(props.editor, props.found.pos, layout)}
      />
      <Choice
        label="When one is shorter"
        value={v.align}
        options={[
          { value: "top", label: "Start at the top" },
          { value: "center", label: "In the middle" },
        ]}
        onChange={(align) => set({ align })}
      />
      <Note>On a phone the columns stand under each other.</Note>
    </>
  );
}

function SectionSettings(props: Props) {
  const { v, set } = useStored("section", props);
  return (
    <>
      <Choice
        label="Background"
        value={v.tone}
        options={[
          {
            value: "grey",
            label: "Light grey",
            picture: <Swatch className="bg-muted" />,
          },
          {
            value: "red",
            label: "Light red",
            picture: <Swatch className="bg-primary/15" />,
          },
          {
            value: "dark",
            label: "Dark",
            picture: <Swatch className="bg-neutral-950" />,
          },
          {
            value: "line",
            label: "Only a border",
            picture: <Swatch className="bg-background" />,
          },
        ]}
        onChange={(tone) => set({ tone })}
      />
      <Choice
        label="Room inside"
        value={v.room}
        options={ROOMS}
        onChange={(room) => set({ room })}
      />
    </>
  );
}

const ROOMS: { value: (typeof SPACES)[number]; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Normal" },
  { value: "large", label: "Large" },
];

function SpaceSettings(props: Props) {
  const { v, set } = useStored("space", props);
  return (
    <>
      <Choice
        label="Height"
        value={v.size}
        options={ROOMS}
        onChange={(size) => set({ size })}
      />
      <Note>
        Empty room between two blocks. Readers don&apos;t see the lines.
      </Note>
    </>
  );
}

/* ------------------------------------------------------------------ words */

function ButtonSettings(props: Props) {
  const { v, id, set } = useStored("button", props);
  // Kept as it's typed; the block only takes a link that works
  const [href, setHref] = useState(v.href);
  return (
    <>
      <TextField
        id={id("label")}
        label="Words on the button"
        value={v.label}
        maxLength={60}
        onText={(label) => set({ label })}
      />
      <TextField
        id={id("href")}
        label="Opens"
        placeholder="https://… or /product/…"
        value={href}
        error={
          href.trim() && !v.href
            ? "Use a full link (https://…) or a page on this site (/…)"
            : undefined
        }
        hint={
          v.href
            ? "Without a link the button isn't on the website."
            : "Paste a link, or a page on this site such as /request-quote. Without one the button isn't on the website."
        }
        autoFocus={!v.href}
        onText={(text) => {
          setHref(text);
          const link = text.trim().replace(/^www\./i, "https://www.");
          set({ href: isSafeHref(link) ? link : "" });
        }}
      />
      <Choice
        label="Look"
        value={v.look}
        options={[
          { value: "solid", label: "Red" },
          { value: "outline", label: "White" },
        ]}
        onChange={(look) => set({ look })}
      />
      <Choice
        label="Place"
        value={v.align}
        options={[
          { value: "left", label: "Left" },
          { value: "center", label: "Middle" },
        ]}
        onChange={(align) => set({ align })}
      />
    </>
  );
}

function NoticeSettings(props: Props) {
  const { v, id, set } = useStored("notice", props);
  return (
    <>
      <Choice
        label="Kind"
        value={v.kind}
        options={[
          { value: "tip", label: "Tip" },
          { value: "note", label: "Good to know" },
          { value: "warning", label: "Warning" },
        ]}
        onChange={(kind) => set({ kind })}
      />
      <TextField
        id={id("title")}
        label="Heading"
        placeholder={noticeLook({ ...v, title: "" }).title}
        hint="Leave empty for the usual one."
        value={v.title}
        maxLength={80}
        onText={(title) => set({ title })}
      />
      <Note>Write the text in the box itself.</Note>
    </>
  );
}

function FaqSettings({ editor, found }: Props) {
  const questions = useEditorState({
    editor,
    selector: (now) => questionsAt(now.editor.state, found.pos),
  });
  return (
    <>
      <ol className="divide-y rounded-xl border bg-background">
        {questions.map((q, i) => (
          <li
            key={q.pos}
            className="flex items-center gap-1 py-1.5 pr-1.5 pl-3"
          >
            <span className="line-clamp-2 min-w-0 flex-1 text-[13px]">
              {q.text || (
                <span className="text-muted-foreground">Not written yet</span>
              )}
            </span>
            <button
              type="button"
              disabled={!i}
              aria-label={`Move question ${i + 1} up`}
              onClick={() => moveBlock(editor, q.pos, -1)}
              className={small}
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={i === questions.length - 1}
              aria-label={`Move question ${i + 1} down`}
              onClick={() => moveBlock(editor, q.pos, 1)}
              className={small}
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={questions.length < 2}
              aria-label={`Remove question ${i + 1}`}
              onClick={() => removeBlock(editor, q.pos)}
              className={cn(small, "hover:text-destructive")}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => addQuestion(editor, found.pos)}
        className={btn}
      >
        <Plus className="size-4" aria-hidden="true" />
        Add a question
      </button>
      <Note>
        Readers see the questions and press one to read its answer. Google and
        AI assistants read them too.
      </Note>
    </>
  );
}
const small = cn(
  lineAction,
  "size-8 disabled:pointer-events-none disabled:opacity-30",
);

/* -------------------------------------------------------------- the shop */

function ProductPick({
  slug,
  onPick,
  onClear,
}: {
  slug: string;
  onPick: (slug: string) => void;
  /** For one that can be left out. */
  onClear?: () => void;
}) {
  const [changing, setChanging] = useState(false);
  const product = useProducts(slug ? [slug] : []).get(slug);
  if (slug && !changing)
    return (
      <div className="rounded-xl border bg-background px-3 py-2.5 text-sm">
        <p className={cn("font-medium", product === null && "text-amber-800")}>
          {product === undefined
            ? "Loading…"
            : (product?.name ?? "Not on the website any more")}
        </p>
        <p className="mt-1.5 flex gap-4 text-[13px] font-medium">
          <button
            type="button"
            onClick={() => setChanging(true)}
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
        </p>
      </div>
    );
  return (
    // Looking for one isn't a change to the article
    <div onChange={(e) => e.stopPropagation()}>
      <SearchPicker<ProductHit>
        search={findProducts}
        title={(p) => p.name}
        detail={(p) => p.detail}
        placeholder="Model, name or brand"
        recent="Changed last"
        autoFocus={changing || !onClear}
        onLeave={() => setChanging(false)}
        onPick={(p) => {
          setChanging(false);
          onPick(p.id);
        }}
      />
    </div>
  );
}

function ProductSettings(props: Props) {
  const { v, set } = useStored("product", props);
  return (
    <>
      <ProductPick slug={v.slug} onPick={(slug) => set({ slug })} />
      <Note>
        Its photo, price and stock are always those of the shop, also when they
        change later.
      </Note>
    </>
  );
}

function QuotationSettings(props: Props) {
  const { v, id, set } = useStored("quotation", props);
  return (
    <>
      <TextField
        id={id("title")}
        label="Heading"
        value={v.title}
        maxLength={120}
        onText={(title) => set({ title })}
      />
      <AreaField
        id={id("text")}
        label="Text"
        value={v.text}
        rows={3}
        maxLength={300}
        onText={(text) => set({ text })}
      />
      <TextField
        id={id("label")}
        label="Words on the button"
        placeholder="Request a quotation"
        value={v.label}
        maxLength={60}
        onText={(label) => set({ label })}
      />
      <Choice
        label="Look"
        value={v.look}
        options={[
          {
            value: "dark",
            label: "Dark",
            picture: <Swatch className="bg-neutral-950" />,
          },
          {
            value: "light",
            label: "Light red",
            picture: <Swatch className="bg-primary/15" />,
          },
        ]}
        onChange={(look) => set({ look })}
      />
      <div className="space-y-1.5">
        <p className="text-sm font-medium">About a product (optional)</p>
        <ProductPick
          slug={v.product}
          onPick={(product) => set({ product })}
          onClear={() => set({ product: "" })}
        />
        <Note>The request form then opens with this product filled in.</Note>
      </div>
    </>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>
);
