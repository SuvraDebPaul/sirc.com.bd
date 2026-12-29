// src/components/admin/website/writer/writing-screen.tsx
// The page an article is written on: the bar on top saves, previews and publishes, the settings
// are in a panel beside it, and between them is the text alone or the article as visitors see it.
"use client";

import { type ReactNode, useState } from "react";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import { postGaps } from "@/lib/content/gaps";
import type { TopicKind } from "@/lib/content/topics";
import { cn } from "@/lib/utils";
import { BlockSettings } from "../blocks/settings";
import { siteWords } from "../page-words";
import { VisualPage } from "../visual/visual-page";
import { ArticleBar } from "./article-bar";
import { SettingsPanel } from "./settings-panel";
import { useArticle } from "./use-article";
import { WritingPage } from "./writing-page";

export function WritingScreen({
  visual,
  names,
  saved,
  notice,
  onDelete,
  ...article
}: Omit<Parameters<typeof useArticle>[0], "className"> & {
  /** As visitors see it, instead of the text alone. */
  visual: boolean;
  names: Record<TopicKind, string[]>;
  /** What was saved before the page opened: "Published". */
  saved?: string;
  /** Above the article. */
  notice?: ReactNode;
  /** For admins. */
  onDelete?: () => Promise<{ error?: string } | undefined>;
}) {
  const a = useArticle({
    ...article,
    className: visual ? "min-h-40" : "min-h-[50vh] pb-24",
  });
  const { c, post, editor, panel } = a;
  const [deleting, setDeleting] = useState(false);
  const Page = visual ? VisualPage : WritingPage;

  return (
    <form
      ref={c.form}
      noValidate
      onChange={c.touch}
      onSubmit={(e) => {
        e.preventDefault();
        a.save("save");
      }}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          a.save("save");
        }
      }}
      className="flex min-h-dvh flex-col bg-white"
    >
      {post ? <input type="hidden" name="id" value={post.id} /> : null}
      {visual ? <input type="hidden" name="screen" value="visual" /> : null}
      <input type="hidden" name="body" value={a.json} />
      {a.photo.field}

      <ArticleBar
        a={a}
        visual={visual}
        saved={saved}
        onDelete={post && onDelete && (() => setDeleting(true))}
      />
      {a.telling ? (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-4 z-40 mx-auto w-fit max-w-xl rounded-xl border border-destructive/20 bg-red-50 px-5 py-3 text-sm font-medium text-red-800 shadow-lg"
        >
          {c.state.error}
        </p>
      ) : null}

      <div className="flex flex-1 items-stretch">
        <div className="flex min-w-0 flex-1 flex-col">
          <Page a={a} notice={notice} />
        </div>
        <SettingsPanel
          c={c}
          tab={a.tab}
          onTab={a.setTab}
          block={
            editor ? (
              <BlockSettings
                editor={editor}
                blocks={a.blocks}
                uploads={{ getTicket: c.getTicket, uploaded: c.uploaded }}
              />
            ) : null
          }
          about={a.about}
          onAbout={a.setAbout}
          names={names}
          gaps={postGaps({
            summary: c.summary,
            text: c.facts.written,
            cover: c.cover,
            productLinks: c.facts.products,
          })}
          onClose={() => a.setPanel(false)}
          className={cn(
            "w-[22rem] shrink-0 overflow-y-auto border-l [scrollbar-width:thin] bg-[#f7f6f6] p-5",
            "max-xl:fixed max-xl:top-16 max-xl:right-0 max-xl:bottom-0 max-xl:z-30 max-xl:shadow-2xl max-sm:w-full",
            "xl:sticky xl:top-16 xl:h-[calc(100dvh-4rem)]",
            panel === null ? "max-xl:hidden" : !panel && "hidden",
          )}
        />
      </div>

      {deleting && post && onDelete ? (
        <DeleteDialog
          title="Delete article"
          onClose={() => setDeleting(false)}
          onDelete={onDelete}
        >
          <div className="space-y-3 text-sm">
            <p>
              This permanently deletes <strong>{post.title}</strong> and the
              photos uploaded into it. It can&apos;t be undone.
            </p>
            {c.published ? (
              <p className="text-muted-foreground">
                {siteWords.only} Use “{siteWords.hide}” under More instead. You
                can put it back any time.
              </p>
            ) : null}
          </div>
        </DeleteDialog>
      ) : null}
    </form>
  );
}
