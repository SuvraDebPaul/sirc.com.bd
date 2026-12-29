// src/components/admin/website/writer/writing-page.tsx
// For writing: only the title and the text, in the look they have on the website.
"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AddBeside } from "../blocks/add-block";
import { BlockBar } from "../blocks/block-bar";
import { ArticleText } from "./article-text";
import { ArticleToolbar } from "./article-toolbar";
import { GrowingText } from "./growing-text";
import type { Article } from "./use-article";

export function WritingPage({ a, notice }: { a: Article; notice?: ReactNode }) {
  const { c, editor } = a;
  return (
    <>
      <ArticleToolbar a={a} className="mx-auto max-w-5xl" />
      <div className="px-5 pt-8 sm:px-14 sm:pt-12">
        <div className="mx-auto max-w-3xl">
          {notice}
          <GrowingText
            id={c.id("title")}
            name="title"
            label="Title"
            value={c.name}
            error={c.errors.title}
            maxLength={160}
            look={cn(
              "font-heading text-3xl leading-tight font-semibold tracking-tight sm:text-4xl",
              "text-foreground",
            )}
            autoFocus={!a.post}
            onText={c.rename}
            onDone={() => editor?.commands.focus("start")}
          />
          <div className="mt-8 border-t pt-8">
            <ArticleText a={a}>
              {(editor) => (
                <>
                  <AddBeside
                    editor={editor}
                    photo={a.photo}
                    onSettings={a.openBlock}
                  />
                  <BlockBar
                    editor={editor}
                    blocks={a.blocks}
                    onSettings={a.openBlock}
                  />
                </>
              )}
            </ArticleText>
          </div>
        </div>
      </div>
    </>
  );
}
