// src/components/admin/website/writer/use-article.ts
// Everything about an article that's being changed, whichever screen it's on: what's in the
// boxes, the text, the copy kept in the browser, saving, and which settings are shown.
"use client";

import { useEditorState } from "@tiptap/react";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  useRichText,
  useTextPhoto,
} from "@/components/admin/shared/forms/rich-text-tools";
import {
  discardPostImages,
  getPostImageTicket,
  savePost,
} from "@/lib/admin/website/post-actions";
import type { PostForEdit } from "@/lib/admin/website/posts";
import {
  type ArticleValues,
  dropCopy,
  fieldsOf,
  keepCopy,
  tellSaved,
} from "@/lib/content/article-copy";
import { articleBlocks } from "../blocks/nodes";
import { blocksAt, placeBlock } from "../blocks/tree";
import { useContentForm } from "../content-form";
import type { Tab } from "./settings-panel";

/** What the screen shows: a copy kept in the browser at some time, or else a save. */
export type Shown = { copy: number | null; save: string | null };

/** What the settings hold besides the cover, the summary and the address. */
export type About = Pick<
  ArticleValues,
  "category" | "tags" | "author" | "publishedAt"
>;

/** Boxes that are beside the text, not in it. */
const inPanel = (errors: object) =>
  Object.keys(errors).some((field) => field !== "title" && field !== "body");

export type Article = ReturnType<typeof useArticle>;

export function useArticle({
  post,
  start,
  uploads,
  keeping,
  onShown,
  className,
}: {
  /** Leave out to write a new one. */
  post?: PostForEdit;
  start: ArticleValues;
  /** The photos uploaded meanwhile, when it starts from work that isn't saved. */
  uploads?: string[];
  /** False while an older copy waits for a decision. */
  keeping: boolean;
  onShown: (shown: Shown) => void;
  /** Of the text. */
  className: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [kept, setKept] = useState(Boolean(uploads));
  const [panel, setPanel] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("article");
  /** Shows what a failed save says, until something is changed. */
  const [telling, setTelling] = useState(false);
  const [about, setAbout] = useState<About>({
    category: start.category,
    tags: start.tags,
    author: start.author,
    publishedAt: start.publishedAt,
  });

  const c = useContentForm({
    page: post,
    start: {
      name: start.title,
      summary: start.excerpt,
      text: start.body,
      unsaved: uploads && {
        slug: start.slug,
        cover: start.coverImage,
        uploads,
      },
    },
    save: savePost,
    discard: discardPostImages,
    ticket: getPostImageTicket,
    onTouch: () => {
      setTelling(false);
      timer.current ??= setTimeout(() => keep(), 1000);
    },
  });
  const { state, pending, dirty } = c;

  /** Puts what's in the form in the browser now. */
  function keep() {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!keeping || !c.form.current) return;
    const at = Date.now();
    const done = keepCopy(post?.id, {
      at,
      base: c.opened ?? null,
      fields: fieldsOf(new FormData(c.form.current)),
      uploads: c.uploads(),
    });
    setKept(done);
    if (done) onShown({ copy: at, save: c.opened ?? null });
  }
  const keepNow = () => {
    if (timer.current) keep();
  };

  // Before the window or the page goes away, or another tab with the article is used
  const leaving = useEffectEvent(keepNow);
  useLayoutEffect(() => {
    const hidden = () => {
      if (document.visibilityState === "hidden") leaving();
    };
    const away = () => leaving();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", away);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", away);
      leaving();
    };
  }, []);

  // Saved: the copy has done its work, unless something was typed meanwhile
  const handled = useRef(state);
  const afterSave = useEffectEvent(() => {
    if (handled.current === state) return;
    handled.current = state;
    if (!state.ok) return;
    if (dirty) keep();
    else {
      clearTimeout(timer.current);
      timer.current = undefined;
      dropCopy(post?.id);
      onShown({ copy: null, save: state.updatedAt ?? null });
    }
    tellSaved(post?.id, state.updatedAt);
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each answer
  useEffect(() => afterSave(), [state]);

  // A box to fix can be in the closed panel
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    setTelling(Boolean(state.error));
    if (inPanel(state.fieldErrors ?? {})) {
      setPanel(true);
      setTab("article");
    }
  }

  const { editor, json } = useRichText({
    id: c.id("body"),
    label: "Article text",
    initial: c.text,
    blocks: articleBlocks,
    className,
    onChange: c.setText,
  });
  const photo = useTextPhoto(editor, c.getTicket, c.uploaded, (into, attrs) =>
    placeBlock(into, { type: "image", attrs }),
  );
  /** Those around the cursor, from the outside in. */
  const blocks =
    useEditorState({
      editor,
      selector: (now) => (now.editor ? blocksAt(now.editor.state) : []),
    }) ?? [];
  // The panel goes along: with the block that's worked on, or else with the article
  const current = blocks.at(-1);
  const at = current ? `${current.type} ${current.pos}` : "";
  const [before, setBefore] = useState(at);
  if (at !== before) {
    setBefore(at);
    setTab(at ? "block" : "article");
  }
  const open = (which: Tab) => {
    setTab(which);
    setPanel(true);
  };

  return {
    c,
    post,
    start,
    about,
    setAbout: (change: Partial<About>) => {
      setAbout((now) => ({ ...now, ...change }));
      c.touch();
    },
    editor,
    json,
    photo,
    blocks,
    /** null: open where there's room for it. */
    panel,
    setPanel,
    tab,
    setTab,
    openArticle: () => open("article"),
    openBlock: () => open("block"),
    kept,
    telling: telling && !pending,
    keepNow,
    save: (intent: Parameters<typeof c.submit>[0]) => {
      if (pending) return;
      keepNow();
      c.submit(intent);
    },
  };
}
