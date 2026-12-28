// src/components/admin/rich-text-editor.tsx
// The article editor: headings, lists, quotes, links and photos, saved as JSON into a
// hidden form field. Only used in the back office; the website renders the JSON itself
// (components/content/rich-text.tsx), so visitors never download the editor.
"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { isSafeHref, type RichDoc } from "@/lib/content/rich-text";
import {
  MAX_UPLOAD_BYTES,
  type UploadTicketFields,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";

/** Same look as the article on the website, so writers see what readers will. */
const contentClass = cn(
  "min-h-[24rem] space-y-4 px-5 py-4 text-[16px] leading-relaxed text-foreground/85 outline-none",
  "[&_h2]:pt-3 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-foreground",
  "[&_h3]:pt-2 [&_h3]:font-heading [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground",
  "[&_h4]:font-heading [&_h4]:font-semibold [&_h4]:text-foreground",
  "[&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_li]:marker:text-primary",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:bg-primary/5 [&_blockquote]:py-2 [&_blockquote]:pr-3 [&_blockquote]:pl-4 [&_blockquote]:italic",
  "[&_a]:text-primary [&_a]:underline [&_strong]:font-semibold [&_strong]:text-foreground",
  "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_pre]:rounded-lg [&_pre]:bg-zinc-950 [&_pre]:p-3 [&_pre]:text-zinc-100",
  "[&_hr]:my-6 [&_img]:my-4 [&_img]:max-h-[28rem] [&_img]:rounded-lg [&_img]:border",
  "[&_img.ProseMirror-selectednode]:ring-3 [&_img.ProseMirror-selectednode]:ring-primary/60",
);

export function RichTextEditor({
  id,
  name,
  label,
  initial,
  invalid,
  getTicket,
  onUploaded,
  onChange,
}: {
  id: string;
  /** Hidden field that carries the JSON. */
  name: string;
  /** Accessible name of the text box, e.g. "Article text". */
  label: string;
  initial: RichDoc;
  invalid?: boolean;
  /** Omit for text without photos (the photo button is hidden). */
  getTicket?: () => Promise<UploadTicketFields | { error: string }>;
  /** Every photo uploaded here, so unused ones can be deleted again. */
  onUploaded?: (url: string) => void;
  onChange?: (doc: RichDoc) => void;
}) {
  const [json, setJson] = useState(() => JSON.stringify(initial));
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          HTMLAttributes: { rel: "noopener noreferrer", target: null },
        },
      }),
      Image.configure({ inline: false }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        id,
        class: contentClass,
        "aria-label": label,
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor }) => {
      const doc = editor.getJSON();
      setJson(JSON.stringify(doc));
      onChange?.(doc as RichDoc);
    },
  });

  return (
    <div
      className={cn(
        // Clipped, not hidden: the buttons stay in view while a long text scrolls
        "overflow-clip rounded-xl border bg-background shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive",
      )}
    >
      <input type="hidden" name={name} value={json} />
      <div className="sticky top-16 z-10 bg-background lg:top-18">
        {editor ? (
          <>
            <Toolbar
              editor={editor}
              getTicket={getTicket}
              onUploaded={onUploaded}
            />
            <ImageDetails editor={editor} />
          </>
        ) : (
          <div className="h-11 border-b bg-muted/40" />
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

type Editor = NonNullable<ReturnType<typeof useEditor>>;

function Toolbar({
  editor,
  getTicket,
  onUploaded,
}: {
  editor: Editor;
  getTicket?: () => Promise<UploadTicketFields | { error: string }>;
  onUploaded?: (url: string) => void;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const chain = () => editor.chain().focus();

  const openLink = () => {
    setHref(s.href);
    setLinkError(null);
    setLinkOpen(true);
  };
  const applyLink = () => {
    let url = href.trim();
    if (!url) {
      chain().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (/^www\./i.test(url)) url = `https://${url}`;
    if (!isSafeHref(url)) {
      setLinkError(
        "Use a full link (https://…), an email (mailto:…) or a page on this site (/…).",
      );
      return;
    }
    chain().extendMarkRange("link").setLink({ href: url }).run();
    setLinkOpen(false);
  };

  const upload = (file: File) =>
    start(async () => {
      setStatus(null);
      try {
        if (!file.type.startsWith("image/"))
          throw new Error("Choose an image file.");
        if (file.size > MAX_UPLOAD_BYTES)
          throw new Error("The image is over 10 MB.");
        if (!getTicket) return;
        const ticket = await getTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading photo… ${p}%`),
        );
        onUploaded?.(res.secure_url);
        const alt = file.name
          .replace(/\.[a-z0-9]+$/i, "")
          .replace(/[-_]+/g, " ");
        chain().setImage({ src: res.secure_url, alt }).run();
        setStatus(null);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Upload failed.");
      }
    });

  return (
    <div className="border-b bg-muted/40">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap items-center gap-0.5 px-2 py-1.5"
      >
        <Tool
          label="Heading"
          active={s.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 />
        </Tool>
        <Tool
          label="Sub-heading"
          active={s.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 />
        </Tool>
        <Divider />
        <Tool
          label="Bold"
          active={s.bold}
          onClick={() => chain().toggleBold().run()}
        >
          <Bold />
        </Tool>
        <Tool
          label="Italic"
          active={s.italic}
          onClick={() => chain().toggleItalic().run()}
        >
          <Italic />
        </Tool>
        <Tool
          label="Underline"
          active={s.underline}
          onClick={() => chain().toggleUnderline().run()}
        >
          <Underline />
        </Tool>
        <Tool
          label="Strikethrough"
          active={s.strike}
          onClick={() => chain().toggleStrike().run()}
        >
          <Strikethrough />
        </Tool>
        <Divider />
        <Tool
          label="Bullet list"
          active={s.bullet}
          onClick={() => chain().toggleBulletList().run()}
        >
          <List />
        </Tool>
        <Tool
          label="Numbered list"
          active={s.ordered}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrdered />
        </Tool>
        <Tool
          label="Quote"
          active={s.quote}
          onClick={() => chain().toggleBlockquote().run()}
        >
          <Quote />
        </Tool>
        <Tool
          label="Divider line"
          onClick={() => chain().setHorizontalRule().run()}
        >
          <Minus />
        </Tool>
        <Divider />
        <Tool
          label={s.link ? "Edit link" : "Add link"}
          active={s.link || linkOpen}
          onClick={openLink}
        >
          <Link2 />
        </Tool>
        {s.link ? (
          <Tool
            label="Remove link"
            onClick={() => chain().extendMarkRange("link").unsetLink().run()}
          >
            <Unlink />
          </Tool>
        ) : null}
        {getTicket ? (
          <>
            <Tool
              label="Add photo"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
            </Tool>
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
          </>
        ) : null}
        <span className="ml-auto flex">
          <Tool
            label="Undo"
            disabled={!s.canUndo}
            onClick={() => chain().undo().run()}
          >
            <Undo2 />
          </Tool>
          <Tool
            label="Redo"
            disabled={!s.canRedo}
            onClick={() => chain().redo().run()}
          >
            <Redo2 />
          </Tool>
        </span>
      </div>
      {linkOpen ? (
        <div className="flex flex-wrap items-center gap-2 border-t bg-background px-3 py-2">
          <input
            // biome-ignore lint/a11y/noAutofocus: opened on purpose from the Link button
            autoFocus
            type="text"
            aria-label="Link address"
            placeholder="https://… or /products/…"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLinkOpen(false);
            }}
            className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkOpen(false)}
            className="h-8 rounded-md border px-3 text-sm"
          >
            Cancel
          </button>
          {linkError ? (
            <p className="w-full text-xs text-destructive">{linkError}</p>
          ) : (
            <p className="w-full text-xs text-muted-foreground">
              Select the words first. Leave empty and Apply to remove the link.
            </p>
          )}
        </div>
      ) : null}
      {status ? (
        <output className="block border-t bg-background px-3 py-1.5 text-xs text-muted-foreground">
          {status}
        </output>
      ) : null}
    </div>
  );
}

/** Description and caption of the selected photo. */
function ImageDetails({ editor }: { editor: Editor }) {
  const img = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e.isActive("image")
        ? {
            alt: (e.getAttributes("image").alt as string) ?? "",
            title: (e.getAttributes("image").title as string) ?? "",
          }
        : null,
  });
  if (!img) return null;
  const set = (attrs: { alt?: string; title?: string }) =>
    editor.chain().updateAttributes("image", attrs).run();
  return (
    <div className="grid items-end gap-2 border-b bg-primary/5 px-3 py-2 sm:grid-cols-2">
      <label className="text-xs font-medium">
        Photo description (for screen readers and Google)
        <input
          value={img.alt}
          maxLength={200}
          onChange={(e) => set({ alt: e.target.value })}
          className="mt-1 h-8 w-full rounded-md border bg-background px-2.5 text-sm font-normal outline-none focus-visible:border-ring"
        />
      </label>
      <label className="text-xs font-medium">
        Caption under the photo (optional)
        <input
          value={img.title}
          maxLength={200}
          onChange={(e) => set({ title: e.target.value })}
          className="mt-1 h-8 w-full rounded-md border bg-background px-2.5 text-sm font-normal outline-none focus-visible:border-ring"
        />
      </label>
      <button
        type="button"
        onClick={() => editor.chain().focus().deleteSelection().run()}
        className="inline-flex h-8 items-center gap-1.5 justify-self-start rounded-md border bg-background px-2.5 text-xs font-medium text-destructive hover:bg-destructive/5 sm:col-span-2"
      >
        <Trash2 className="size-3.5" aria-hidden />
        Remove photo
      </button>
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the text selection while clicking a button
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-md text-foreground/75 hover:bg-background hover:text-foreground disabled:opacity-40 [&_svg]:size-4",
        active && "bg-background text-primary shadow-xs",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />;
}
