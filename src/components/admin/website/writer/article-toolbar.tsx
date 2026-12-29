// src/components/admin/website/writer/article-toolbar.tsx
// The buttons above an article: adding a block, and how the text looks.
"use client";

import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { TextToolbar } from "@/components/admin/shared/forms/text-toolbar";
import { AddBlock } from "../blocks/add-block";
import type { Article } from "./use-article";

export function ArticleToolbar({
  a: { editor, photo, openBlock },
  end,
  className,
}: {
  a: Article;
  /** After the other buttons. */
  end?: ReactNode;
  className: string;
}) {
  return (
    <div className="sticky top-16 z-20 bg-background">
      {editor ? (
        <TextToolbar
          editor={editor}
          photo={photo}
          className={className}
          end={end}
          start={
            <AddBlock
              editor={editor}
              photo={photo}
              onSettings={openBlock}
              className="mr-1.5 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border bg-background px-2.5 text-[13px] font-medium outline-none hover:border-foreground/25 focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add
            </AddBlock>
          }
        />
      ) : (
        <div className="h-11 border-b bg-muted/40" />
      )}
    </div>
  );
}
