// src/components/admin/website/writer/article-text.tsx
// The text of an article, to be changed where it stands. What lies over it, like the bar on a
// block, goes in as `children` and is placed from where the text starts.
"use client";

import { EditorContent, useEditorState } from "@tiptap/react";
import type { ReactNode } from "react";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import type { Article } from "./use-article";

export function ArticleText({
  a: { c, editor },
  children,
}: {
  a: Article;
  children: (editor: Editor) => ReactNode;
}) {
  const { body: error } = c.errors;
  return (
    <>
      {error ? (
        <p data-invalid className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="relative">
        {editor ? (
          <>
            {children(editor)}
            <Hint editor={editor} />
          </>
        ) : null}
        <EditorContent editor={editor} />
      </div>
    </>
  );
}

/** On the first line, while there's no text. */
function Hint({ editor }: { editor: Editor }) {
  const empty = useEditorState({ editor, selector: (s) => s.editor.isEmpty });
  return empty ? (
    <p
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 text-[17px] text-muted-foreground/70"
    >
      Write here, or press + to add a heading, photo or another block
    </p>
  ) : null;
}
