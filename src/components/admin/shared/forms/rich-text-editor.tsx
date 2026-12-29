// src/components/admin/shared/forms/rich-text-editor.tsx
// The article editor in a box of a form: headings, lists, quotes, links and photos, saved as
// JSON into a hidden field. Only used in the back office; the website renders the JSON itself
// (components/content/rich-text.tsx), so visitors never download the editor.
"use client";

import { EditorContent } from "@tiptap/react";
import type { RichDoc } from "@/lib/content/rich-text";
import type { GetTicket } from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { PhotoDetails, useRichText, useTextPhoto } from "./rich-text-tools";
import { TextToolbar } from "./text-toolbar";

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
  getTicket?: GetTicket;
  /** Every photo uploaded here, so unused ones can be deleted again. */
  onUploaded?: (url: string) => void;
  onChange?: (doc: RichDoc) => void;
}) {
  const { editor, json } = useRichText({
    id,
    label,
    initial,
    className:
      "min-h-[24rem] px-5 py-4 [&_figure.ProseMirror-selectednode>img]:ring-3 [&_figure.ProseMirror-selectednode>img]:ring-primary/60",
    onChange,
  });
  const photo = useTextPhoto(editor, getTicket, onUploaded);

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
            <TextToolbar
              editor={editor}
              photo={getTicket ? photo : undefined}
            />
            <PhotoDetails editor={editor} />
          </>
        ) : (
          <div className="h-11 border-b bg-muted/40" />
        )}
      </div>
      {getTicket ? photo.field : null}
      <EditorContent editor={editor} />
    </div>
  );
}
