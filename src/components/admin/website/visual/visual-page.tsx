// src/components/admin/website/visual/visual-page.tsx
// The article as visitors see it, to be changed where it stands: click words to type, drag
// blocks by their handle, and see it as wide as on a computer, tablet or phone. What isn't text
// opens its place in the settings.
"use client";

import { useEditorState } from "@tiptap/react";
import { ImagePlus, Monitor, Smartphone, Tablet } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { goTo } from "@/components/admin/shared/forms/form-layout";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import { articleLook } from "@/components/content/blocks/look";
import { CoverImage } from "@/components/content/cover-image";
import { formatPostDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { BlockBar } from "../blocks/block-bar";
import { chosenAt } from "../blocks/tree";
import { ArticleText } from "../writer/article-text";
import { ArticleToolbar } from "../writer/article-toolbar";
import { GrowingText } from "../writer/growing-text";
import type { Article } from "../writer/use-article";
import { BlockHandle, DragMarks } from "./block-handle";
import { useDrag } from "./use-drag";

const SCREENS = [
  { id: "computer", label: "Computer", Icon: Monitor, width: "" },
  { id: "tablet", label: "Tablet", Icon: Tablet, width: "max-w-3xl" },
  { id: "phone", label: "Phone", Icon: Smartphone, width: "max-w-[24.375rem]" },
] as const;

export function VisualPage({ a, notice }: { a: Article; notice?: ReactNode }) {
  const { c, about, editor } = a;
  const [screen, setScreen] = useState<(typeof SCREENS)[number]>(SCREENS[0]);
  const { headings } = c.facts;

  /** Opens the settings where this is. */
  const edit = (field: string) => () => goTo(c.id(field), a.openArticle);

  return (
    <>
      <ArticleToolbar
        a={a}
        className="sm:px-5"
        end={
          <fieldset
            aria-label="Show it as on a"
            className="ml-2 flex gap-0.5 border-l pl-2.5 max-md:hidden"
          >
            {SCREENS.map((s) => (
              <button
                key={s.id}
                type="button"
                title={s.label}
                aria-label={s.label}
                aria-pressed={s === screen}
                onClick={() => setScreen(s)}
                className={cn(
                  "grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
                  s === screen && "bg-foreground/10 text-foreground",
                )}
              >
                <s.Icon className="size-4" aria-hidden="true" />
              </button>
            ))}
          </fieldset>
        }
      />
      <div className="flex-1 bg-[#e9e7e7] md:p-5">
        {notice ? (
          <div className="mx-auto max-w-3xl max-md:p-4">{notice}</div>
        ) : null}
        <div
          className={cn(
            "@container/page mx-auto min-h-full bg-background md:rounded-xl md:shadow-sm",
            screen.width,
          )}
        >
          {/* As wide as on the website, and beside it the contents where there's room for both */}
          <div className="mx-auto grid w-11/12 gap-16 py-10 @min-[79rem]/page:grid-cols-[minmax(0,1fr)_20rem]">
            <article className="mx-auto w-full max-w-3xl min-w-0 @min-[79rem]/page:mx-0">
              <div className={articleLook.meta}>
                <Part label="Category" onEdit={edit("category")}>
                  <span className={articleLook.category}>
                    {about.category || "No category yet"}
                  </span>
                </Part>
                <Part label="Date" onEdit={edit("publishedAt")}>
                  {about.publishedAt
                    ? formatPostDate(about.publishedAt)
                    : "The day it's published"}
                </Part>
                <span aria-hidden="true">·</span>
                {c.facts.minutes} min read
              </div>
              <div className="mt-4">
                <GrowingText
                  id={c.id("title")}
                  name="title"
                  label="Title"
                  value={c.name}
                  error={c.errors.title}
                  maxLength={160}
                  look={cn(articleLook.title, "@min-[40rem]/page:text-4xl")}
                  autoFocus={!a.post}
                  onText={c.rename}
                  onDone={() => editor?.commands.focus("start")}
                />
              </div>
              <div className="mt-4">
                {/* The settings have the box that's saved */}
                <GrowingText
                  label="Summary: one or two sentences about the article"
                  value={c.summary}
                  maxLength={300}
                  look={articleLook.excerpt}
                  onText={c.setSummary}
                  onDone={() => editor?.commands.focus("start")}
                />
              </div>
              <p className={articleLook.author}>
                <Part label="Author" onEdit={edit("author")}>
                  By {about.author || "…"}
                </Part>
              </p>
              <Cover src={c.cover} onEdit={edit("coverImage")} />
              <div className={articleLook.text}>
                <ArticleText a={a}>
                  {(editor) => <Blocks a={a} editor={editor} />}
                </ArticleText>
              </div>
              <div className={articleLook.tags}>
                {about.tags.map((t) => (
                  <Part key={t} label="Tags" onEdit={edit("tags")}>
                    <span className={articleLook.tag}>{t}</span>
                  </Part>
                ))}
                {about.tags.length ? null : (
                  <Part label="Tags" onEdit={edit("tags")}>
                    <span className={articleLook.tag}>No tags yet</span>
                  </Part>
                )}
              </div>
            </article>
            {headings.length > 2 ? (
              <aside className="sticky top-36 hidden self-start @min-[79rem]/page:block">
                <div className={articleLook.contents.box}>
                  <p className={articleLook.contents.title}>In this article</p>
                  <ul className={articleLook.contents.list}>
                    {headings.map((h) => (
                      <li key={h.id} className={articleLook.contents.line}>
                        {h.text}
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/** The bar on the chosen block, the handles, and what shows while one is dragged. */
function Blocks({ a, editor }: { a: Article; editor: Editor }) {
  const label = useRef<HTMLElement>(null);
  const { held, grab } = useDrag(editor, label);
  const chosen = useEditorState({
    editor,
    selector: (now) => chosenAt(now.editor.state),
  });
  return (
    <>
      <BlockHandle
        editor={editor}
        photo={a.photo}
        chosen={chosen?.pos}
        held={held}
        onGrab={grab}
        onSettings={a.openBlock}
      />
      {held ? <DragMarks editor={editor} held={held} label={label} /> : null}
      <BlockBar
        editor={editor}
        blocks={a.blocks}
        found={chosen}
        onSettings={a.openBlock}
        onGrab={grab}
        hidden={Boolean(held)}
      />
    </>
  );
}

/** Something of the article that's changed in the settings. */
const Part = ({
  label,
  onEdit,
  children,
}: {
  label: string;
  onEdit: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    title={`${label}: click to change`}
    onClick={onEdit}
    className="rounded-full outline-offset-4 outline-primary/50 hover:outline-1 hover:outline-dashed focus-visible:outline-2"
  >
    {children}
  </button>
);

const Cover = ({ src, onEdit }: { src: string; onEdit: () => void }) => (
  <button
    type="button"
    onClick={onEdit}
    className={cn(
      articleLook.cover,
      "group relative block w-full rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-primary/30",
    )}
  >
    {src ? (
      <>
        <CoverImage src={src} alt="" />
        <span className="absolute top-3 right-3 rounded-lg bg-background px-3 py-1.5 text-[13px] font-medium text-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
          Change cover photo
        </span>
      </>
    ) : (
      <span className="flex aspect-[16/9] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-sm text-muted-foreground group-hover:border-primary/40 group-hover:text-primary">
        <ImagePlus className="size-6" aria-hidden="true" />
        Add a cover photo
      </span>
    )}
  </button>
);
