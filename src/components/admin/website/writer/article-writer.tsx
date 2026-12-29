// src/components/admin/website/writer/article-writer.tsx
// Opens the writing screen with the article as it's saved, or with what was written later and
// not saved: that's kept in the browser (lib/content/article-copy.ts), so closing the window
// or losing the connection loses nothing.
"use client";

import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import { btn } from "@/components/admin/shared/styles";
import { formatDateTime } from "@/lib/admin/shared/format";
import { discardPostImages } from "@/lib/admin/website/post-actions";
import type { PostForEdit } from "@/lib/admin/website/posts";
import {
  type ArticleCopy,
  copyKey,
  differs,
  dropCopy,
  hearSaved,
  readCopy,
  startValues,
  tellSaved,
  valuesOf,
} from "@/lib/content/article-copy";
import { imagesOf } from "@/lib/content/rich-text";
import type { TopicKind } from "@/lib/content/topics";
import type { Shown } from "./use-article";
import { WritingScreen } from "./writing-screen";

export function ArticleWriter({
  post,
  names,
  visual = false,
  created = false,
  onDelete,
}: {
  /** Leave out to write a new one. */
  post?: PostForEdit;
  /** Categories and tags in use already. */
  names: Record<TopicKind, string[]>;
  /** On the page that looks like the website. */
  visual?: boolean;
  /** Just saved for the first time. */
  created?: boolean;
  /** For admins. */
  onDelete?: () => Promise<{ error?: string } | undefined>;
}) {
  const id = post?.id;
  const saved = startValues(post);
  const save = post ? post.updatedAt.toISOString() : null;
  // `turn` makes a new screen; `from` is the unsaved work it starts with
  const [{ turn, from }, setStart] = useState<{
    turn: number;
    from: ArticleCopy | null;
  }>({ turn: 0, from: null });
  /** Unsaved work from before someone saved the article again: not opened unasked. */
  const [older, setOlder] = useState<ArticleCopy | null>(null);
  const [dropping, setDropping] = useState(false);
  const shown = useRef<Shown>({ copy: null, save });
  const fresh = useRef(created);

  const addressOf = (which?: string) =>
    `/admin/posts/${which ?? "new"}${visual ? "/visual" : ""}`;

  const open = (copy: ArticleCopy | null) => {
    shown.current = { copy: copy?.at ?? null, save };
    setStart((now) => ({ turn: now.turn + 1, from: copy }));
  };

  // The browser keeps the page for when you come back to it, so this runs each time it's
  // shown, and the screen changes only if there's something else to show
  const check = useEffectEvent(() => {
    if (fresh.current) {
      // The copy of the new article has done its work
      fresh.current = false;
      dropCopy();
      tellSaved(undefined, id);
      window.history.replaceState(null, "", addressOf(id));
    }
    const copy = readCopy(id);
    if (copy && copy.at === shown.current.copy) return;
    // Its own save can be ahead of what the page was opened with, and then stays
    const newer = (save ?? "") > (shown.current.save ?? "");
    if (!copy || !differs(copy, saved)) {
      if (copy) dropCopy(id);
      setOlder(null);
      if (shown.current.copy !== null || newer) open(null);
    } else if (copy.base === save) open(copy);
    else {
      setOlder(copy);
      if (newer) open(null);
    }
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: also when it was saved again
  useEffect(() => check(), [save]);

  // The same article can be open in another tab too, as text or visually. Coming back to this
  // one, it goes on with what was written or saved there
  const router = useRouter();
  const behind = useRef<string | null>(null);
  const back = useEffectEvent(() => {
    if (!document.hasFocus()) return;
    const news = behind.current;
    behind.current = null;
    if (news === null) check();
    // One that was new has its own address now
    else if (news && !id) router.replace(addressOf(news));
    else router.refresh();
  });
  useEffect(() => {
    const quiet = hearSaved(id, (news) => {
      behind.current = news;
      back();
    });
    const other = (e: StorageEvent) => {
      if (e.key === copyKey(id)) back();
    };
    const focus = () => back();
    window.addEventListener("focus", focus);
    window.addEventListener("storage", other);
    return () => {
      quiet();
      window.removeEventListener("focus", focus);
      window.removeEventListener("storage", other);
    };
  }, [id]);

  /** Forgets unsaved work, and deletes the photos that came with it. */
  const forget = (copy: ArticleCopy) => {
    dropCopy(id);
    const used = [saved.coverImage, ...imagesOf(saved.body)];
    const unused = copy.uploads.filter((url) => !used.includes(url));
    if (unused.length) void discardPostImages(unused);
  };

  return (
    <>
      <WritingScreen
        key={turn}
        visual={visual}
        post={post}
        start={from ? valuesOf(from.fields) : saved}
        uploads={from?.uploads}
        names={names}
        saved={
          created
            ? post?.status === "PUBLISHED"
              ? "Published. It's on the blog now"
              : "Draft saved"
            : undefined
        }
        keeping={!older}
        onShown={(now) => {
          shown.current = now;
        }}
        onDelete={onDelete}
        notice={
          older ? (
            <Notice
              text={`You also have changes from ${time(older)} that weren't saved. The article was saved again after that.`}
            >
              <button
                type="button"
                className={btn}
                onClick={() => {
                  setOlder(null);
                  open(older);
                }}
              >
                Open mine
              </button>
              <button
                type="button"
                className={btn}
                onClick={() => {
                  forget(older);
                  setOlder(null);
                }}
              >
                Delete mine
              </button>
            </Notice>
          ) : from ? (
            <Notice
              text={`This is what you wrote until ${time(from)}. It isn't saved yet.`}
            >
              <button
                type="button"
                className={btn}
                onClick={() => setDropping(true)}
              >
                {post ? "Go back to the saved version" : "Start empty instead"}
              </button>
            </Notice>
          ) : null
        }
      />
      {dropping && from ? (
        <Dialog
          title={post ? "Go back to the saved version" : "Start empty"}
          onClose={() => setDropping(false)}
        >
          <div className="space-y-4 text-sm">
            <p>
              What you wrote since {post ? "the last save" : "you started"} will
              be gone. It can&apos;t be undone.
            </p>
            <DialogButtons
              onClose={() => setDropping(false)}
              tone="danger"
              onClick={() => {
                setDropping(false);
                forget(readCopy(id) ?? from);
                open(null);
              }}
            >
              {post ? "Go back" : "Start empty"}
            </DialogButtons>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

const time = (copy: ArticleCopy) => formatDateTime(new Date(copy.at));

const Notice = ({ text, children }: { text: string; children: ReactNode }) => (
  <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-3 text-sm text-amber-950">
    <p className="min-w-0 flex-1 basis-64">{text}</p>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);
