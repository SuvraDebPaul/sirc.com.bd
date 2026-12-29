// src/components/admin/website/writer/article-bar.tsx
// The dark bar on top while an article is written: back to the list, whether it's saved, the
// other ways to look at it, and saving or publishing it.
"use client";

import { ArrowLeft, Ellipsis, Eye, PanelRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionMenu } from "@/components/admin/shared/action-menu";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import {
  heroButton,
  heroPrimary,
  OnDark,
} from "@/components/admin/shared/page/record-hero";
import { formatDateTime } from "@/lib/admin/shared/format";
import { cn } from "@/lib/utils";
import { siteWords } from "../page-words";
import type { Article } from "./use-article";

export function ArticleBar({
  a: { c, post, kept, keepNow, save, setPanel, panel },
  visual,
  saved,
  onDelete,
}: {
  a: Article;
  /** On the page that looks like the website. */
  visual: boolean;
  /** What was saved before the page opened: "Published". */
  saved?: string;
  /** For admins. */
  onDelete?: () => void;
}) {
  const router = useRouter();
  const { state, published, pending, dirty } = c;
  const id = post?.id ?? "new";
  const address = `/admin/posts/${id}`;
  // The same tabs each time: they go on with what's written here
  const other = visual
    ? { label: "Text only", href: address }
    : {
        label: "Edit visually",
        href: `${address}/visual`,
        target: `visual-${id}`,
      };
  return (
    <header className="admin-dark admin-frame sticky top-0 z-30 flex h-16 items-center gap-1.5 px-3 sm:gap-2 sm:px-5">
      <Link
        href="/admin/posts"
        className="inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span className="max-sm:sr-only">Blog</span>
      </Link>
      <span className="max-md:hidden">
        <OnDark>
          <StatusBadge
            status={published ? "ACTIVE" : "DRAFT"}
            label={published ? siteWords.on : siteWords.off}
          />
        </OnDark>
      </span>
      <output className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground max-lg:invisible">
        {pending
          ? "Saving…"
          : dirty
            ? kept
              ? "Not saved yet, kept in this browser"
              : "Not saved yet"
            : state.saved
              ? siteWords.saved[state.saved]
              : (saved ??
                (post ? `Last saved ${formatDateTime(post.updatedAt)}` : ""))}
      </output>
      <Link
        href={other.href}
        target={other.target}
        prefetch={false}
        onClick={keepNow}
        className={cn(heroButton, "max-lg:hidden")}
      >
        {other.label}
      </Link>
      <a
        href={`${address}/preview`}
        target={`preview-${id}`}
        onClick={keepNow}
        className={cn(heroButton, "max-sm:px-2.5")}
      >
        <Eye className="size-4 sm:hidden" aria-hidden="true" />
        <span className="max-sm:sr-only">Preview</span>
      </a>
      <button
        type="button"
        aria-pressed={panel ?? undefined}
        onClick={() =>
          setPanel((now) => !(now ?? matchMedia("(width >= 80rem)").matches))
        }
        className={cn(heroButton, "max-sm:px-2.5")}
      >
        <PanelRight className="size-4 sm:hidden" aria-hidden="true" />
        <span className="max-sm:sr-only">Settings</span>
      </button>
      {published ? null : (
        <button
          type="button"
          disabled={pending}
          onClick={() => save("save")}
          className={heroButton}
        >
          <span>
            Save<span className="max-sm:hidden"> draft</span>
          </span>
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => save(published ? "save" : "publish")}
        className={cn(heroPrimary, "max-sm:px-3")}
      >
        <BusyIcon busy={pending} />
        {published ? "Save changes" : "Publish"}
      </button>
      <ActionMenu
        plus={false}
        className={cn(
          heroButton,
          "max-sm:px-2.5 max-sm:[&>svg:last-child]:hidden",
          !published && !onDelete && "lg:hidden",
        )}
        label={
          <>
            <Ellipsis className="size-4 sm:hidden" aria-hidden="true" />
            <span className="max-sm:sr-only">More</span>
          </>
        }
        items={[
          {
            label: other.label,
            className: "lg:hidden",
            onSelect: () => {
              keepNow();
              if (other.target) window.open(other.href, other.target);
              else router.push(other.href);
            },
          },
          ...(published && post
            ? [
                {
                  label: siteWords.see,
                  href: `/blog/${post.slug}`,
                  newTab: true,
                },
                { label: siteWords.hide, onSelect: () => save("unpublish") },
              ]
            : []),
          ...(onDelete
            ? [{ label: "Delete article", danger: true, onSelect: onDelete }]
            : []),
        ]}
      />
    </header>
  );
}
