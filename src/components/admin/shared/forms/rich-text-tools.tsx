// src/components/admin/shared/forms/rich-text-tools.tsx
// What the article editor is made of: the text itself, which looks as it will on the website,
// uploading a photo into it, and the details of one. The buttons are in text-toolbar.tsx. The boxed editor in most forms
// (rich-text-editor.tsx) and the full page an article is written on both use these.
"use client";

import Image from "@tiptap/extension-image";
import { type Extensions, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useImageUpload } from "@/components/admin/shared/forms/image-upload";
import { thumbUrl } from "@/components/admin/shared/thumb";
import { PHOTO_WIDTH, SPACE } from "@/components/content/blocks/look";
import type { PHOTO_SIZES } from "@/lib/content/blocks";
import { type RichDoc, withoutEmptyEnd } from "@/lib/content/rich-text";
import { type GetTicket, IMAGE_TYPES } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";

/** The same look as components/content/rich-text.tsx, so writers see what readers will. */
const look = cn(
  "@container space-y-5 text-[17px] text-pretty text-foreground/85 outline-none",
  "[&_h2]:pt-4 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground",
  "[&_h3]:pt-2 [&_h3]:font-heading [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground",
  "[&_h4]:pt-2 [&_h4]:font-heading [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-foreground",
  "[&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_li]:pl-1 [&_li]:marker:text-primary",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:bg-primary/5 [&_blockquote]:py-3 [&_blockquote]:pr-4 [&_blockquote]:pl-5 [&_blockquote]:font-heading [&_blockquote]:text-lg [&_blockquote]:font-medium [&_blockquote]:text-foreground [&_blockquote]:italic",
  "[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/30 [&_a]:underline-offset-2 [&_strong]:font-semibold [&_strong]:text-foreground",
  "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em]",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-950 [&_pre]:p-4 [&_pre]:text-sm [&_pre]:text-zinc-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_hr]:my-8 [&_hr]:border-border [&_hr.ProseMirror-selectednode]:ring-3 [&_hr.ProseMirror-selectednode]:ring-primary/40",
);

/** A photo with its caption below, in the size the page needs. */
const Photo = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: "full",
        parseHTML: (el) => el.getAttribute("data-size") ?? "full",
        renderHTML: ({ size }) => ({ "data-size": size }),
      },
    };
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("figure");
      const img = dom.appendChild(document.createElement("img"));
      img.className = "h-auto w-full rounded-xl border bg-muted/30";
      const caption = dom.appendChild(document.createElement("figcaption"));
      caption.className = "mt-2 text-center text-sm text-muted-foreground";
      const show = (attrs: Record<string, unknown>) => {
        const src = thumbUrl(String(attrs.src ?? ""), 1200);
        if (img.getAttribute("src") !== src) img.setAttribute("src", src);
        img.alt = String(attrs.alt ?? "");
        caption.textContent = String(attrs.title ?? "");
        caption.hidden = !attrs.title;
        const size = attrs.size as (typeof PHOTO_SIZES)[number];
        const chosen = "ProseMirror-selectednode";
        dom.className = cn(
          SPACE,
          PHOTO_WIDTH[size],
          dom.classList.contains(chosen) && chosen,
        );
      };
      show(node.attrs);
      return {
        dom,
        update: (next) => {
          if (next.type !== node.type) return false;
          show(next.attrs);
          return true;
        },
      };
    };
  },
}).configure({ inline: false });

export type Editor = NonNullable<ReturnType<typeof useEditor>>;

/** Room kept around what's being written, for the bars above it. */
export const AROUND = { top: 170, bottom: 90, left: 0, right: 0 };

/** What can be in a text; `blocks` come with their own rules for the whole of it. */
export const extensionsFor = (blocks?: Extensions): Extensions => [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      HTMLAttributes: { rel: "noopener noreferrer", target: null },
    },
    ...(blocks ? { document: false } : {}),
  }),
  Photo,
  ...(blocks ?? []),
];

/** The editor, and what's written in it as the text of a form field. */
export function useRichText({
  id,
  label,
  initial,
  blocks,
  className,
  onChange,
}: {
  id: string;
  /** Accessible name of the text box, e.g. "Article text". */
  label: string;
  initial: RichDoc;
  /** What an article can have besides text and photos, with its own rules for the whole text. */
  blocks?: Extensions;
  className?: string;
  onChange?: (doc: RichDoc) => void;
}) {
  const [json, setJson] = useState(() => JSON.stringify(initial));
  const last = useRef("");
  const editor = useEditor({
    immediatelyRender: false,
    extensions: extensionsFor(blocks),
    content: initial,
    editorProps: {
      scrollThreshold: AROUND,
      scrollMargin: AROUND,
      attributes: {
        id,
        class: cn(look, className),
        "aria-label": label,
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onCreate: ({ editor }) => {
      last.current = JSON.stringify(withoutEmptyEnd(editor.getJSON()));
    },
    onUpdate: ({ editor }) => {
      // The editor adds an empty line at the end by itself, which isn't a change
      const doc = withoutEmptyEnd(editor.getJSON()) as RichDoc;
      const text = JSON.stringify(doc);
      if (text === last.current) return;
      last.current = text;
      setJson(text);
      onChange?.(doc);
    },
  });
  return { editor, json };
}

export type TextPhoto = ReturnType<typeof useTextPhoto>;

/** Uploading a photo into the text. `field` has to be on the page for `choose` to work. */
export function useTextPhoto(
  editor: Editor | null,
  getTicket: GetTicket | undefined,
  onUploaded?: (url: string) => void,
  /** Puts it in the text; left out, it goes where the cursor is. */
  place?: (editor: Editor, photo: { src: string; alt: string }) => void,
) {
  const file = useRef<HTMLInputElement>(null);
  const { busy, status, error, upload } = useImageUpload(
    getTicket,
    (url, chosen) => {
      onUploaded?.(url);
      const alt = chosen.name
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ");
      if (!editor) return;
      if (place) place(editor, { src: url, alt });
      else editor.chain().focus().setImage({ src: url, alt }).run();
    },
  );
  return {
    busy,
    status,
    error,
    choose: () => file.current?.click(),
    field: (
      <input
        ref={file}
        type="file"
        accept={IMAGE_TYPES}
        hidden
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = "";
          if (chosen) upload(chosen);
        }}
      />
    ),
  };
}

/** Description and caption of the selected photo. */
export function PhotoDetails({
  editor,
  className,
}: {
  editor: Editor;
  className?: string;
}) {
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
    <div className="border-b bg-primary/5">
      <div
        className={cn(
          "grid items-end gap-2 px-3 py-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]",
          className,
        )}
      >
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
          className="inline-flex h-8 items-center gap-1.5 justify-self-start rounded-md border bg-background px-2.5 text-xs font-medium text-destructive hover:bg-destructive/5 max-lg:sm:col-span-2"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Remove photo
        </button>
      </div>
    </div>
  );
}
