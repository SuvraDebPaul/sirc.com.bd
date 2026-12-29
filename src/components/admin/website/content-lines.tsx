// src/components/admin/website/content-lines.tsx
// The list on the Blog, Solutions, Services, Industries, Activities, Gallery and Home slider
// pages: figures, then every page of that kind with its cover, what it still lacks, and what can be
// done with it. Everything is in the page, so searching and choosing only hides lines.
"use client";

import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState, useTransition } from "react";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import {
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  LineGap,
  LineGroup,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  ListCard,
  ListToolbar,
} from "@/components/admin/shared/lists/list-page";
import {
  FigureButton,
  LineMenu,
  ListSearch,
  ListTab,
  Notice,
} from "@/components/admin/shared/lists/list-tools";
import { btn, primary } from "@/components/admin/shared/styles";
import { Thumb } from "@/components/admin/shared/thumb";
import { RESOURCES_MENU_LIMIT } from "@/config/menus/resources-menu";
import {
  deleteActivity,
  showActivity,
} from "@/lib/admin/website/activity-actions";
import { moveContent } from "@/lib/admin/website/content-order-actions";
import { deleteAlbum, showAlbum } from "@/lib/admin/website/gallery-actions";
import {
  deleteIndustry,
  showIndustry,
} from "@/lib/admin/website/industry-actions";
import { deletePost, showPost } from "@/lib/admin/website/post-actions";
import {
  deleteService,
  showService,
} from "@/lib/admin/website/service-actions";
import {
  deleteSlide,
  moveSlide,
  showSlide,
} from "@/lib/admin/website/slide-actions";
import {
  deleteSolution,
  showSolution,
} from "@/lib/admin/website/solution-actions";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";
import { homeWords, siteWords } from "./page-words";

export type ContentLine = {
  id: string;
  name: string;
  /** On the website, e.g. "/blog/battery-testing". */
  path: string;
  published: boolean;
  cover: string | null;
  detail: string;
  /** Found by the search besides the name. */
  words: string[];
  /** For the filter menu. */
  category?: string;
  tags?: string[];
  /** What isn't filled in yet, e.g. "Cover photo". */
  missing: string[];
  amount?: string;
  when?: string | null;
};

/** `order`: the title of a list that staff put in order themselves. */
const kinds = {
  posts: {
    admin: "/admin/posts",
    one: "article",
    many: "articles",
    add: "Write an article",
    show: showPost,
    remove: deletePost,
    gone: "It also disappears from the pages that link to it as their guide.",
    order: null,
  },
  solutions: {
    admin: "/admin/solutions",
    one: "solution area",
    many: "solution areas",
    add: "Add a solution area",
    show: showSolution,
    remove: deleteSolution,
    gone: "Its page and its place in the Solutions menu go with it.",
    order: "In the order of the Solutions menu",
  },
  services: {
    admin: "/admin/services",
    one: "service",
    many: "services",
    add: "Add a service",
    show: showService,
    remove: deleteService,
    gone: "Its page and its card on other pages go with it.",
    order: "In the order of the website",
  },
  industries: {
    admin: "/admin/industries",
    one: "industry",
    many: "industries",
    add: "Add an industry",
    show: showIndustry,
    remove: deleteIndustry,
    gone: "Its page and its place in the Industries menu go with it.",
    order: "In the order of the Industries menu",
  },
  activities: {
    admin: "/admin/activities",
    one: "activity",
    many: "activities",
    add: "Add an activity",
    show: showActivity,
    remove: deleteActivity,
    gone: "Its page and its place in the Resources menu go with it.",
    order: `In the order of the website (the first ${RESOURCES_MENU_LIMIT.activities} are in the Resources menu)`,
  },
  gallery: {
    admin: "/admin/gallery",
    one: "album",
    many: "albums",
    add: "Add an album",
    show: showAlbum,
    remove: deleteAlbum,
    gone: "It also disappears from the gallery and the Resources menu.",
    order: `In the order of the website (the first ${RESOURCES_MENU_LIMIT.albums} are in the Resources menu)`,
  },
  slides: {
    admin: "/admin/featured",
    one: "slide",
    many: "slides",
    add: "Add a slide",
    show: showSlide,
    remove: deleteSlide,
    gone: "It disappears from the home page. Its products stay in the catalogue.",
    order: "In the order of the home page",
  },
};

/** What the filter chooses by, where there is one. */
const groups: Partial<Record<keyof typeof kinds, string>> = {
  posts: "Category",
  activities: "Kind of work",
};

/** A sentence that fits beside the label. */
const short = (text: string) =>
  text.length > 100
    ? `${text.slice(0, text.lastIndexOf(" ", 98)).replace(/[,;:]$/, "")}…`
    : text;

const shows = {
  all: () => true,
  on: (r: ContentLine) => r.published,
  draft: (r: ContentLine) => !r.published,
  gaps: (r: ContentLine) => r.missing.length > 0,
};
type Show = keyof typeof shows;

/** What's missing in most of them, in the middle of a sentence. */
function mostMissing(rows: ContentLine[]) {
  const n = new Map<string, number>();
  for (const label of rows.flatMap((r) => r.missing))
    n.set(label, (n.get(label) ?? 0) + 1);
  const [first] = [...n].sort((a, b) => b[1] - a[1]);
  return first
    ? `${n.size > 1 ? "Mostly" : "Only"} ${first[0].toLowerCase()}`
    : "";
}

export function ContentLines({
  kind,
  rows,
  what,
  lead,
  canDelete,
  deleted,
  only = {},
  tools,
}: {
  kind: keyof typeof kinds;
  /** In the order of the website; articles with the newest first. */
  rows: ContentLine[];
  /** Beside the number on the website. */
  what: string;
  /** The first white card. */
  lead: ReactNode;
  canDelete: boolean;
  /** Just deleted one on its own page. */
  deleted?: boolean;
  /** What the page opens with: those of a category, or with a tag. */
  only?: { category?: string; tag?: string };
  /** Before the button that adds one. */
  tools?: ReactNode;
}) {
  const { admin, one, many, add, show: put, remove, gone, order } = kinds[kind];
  const group = groups[kind];
  const slides = kind === "slides";
  const words = slides ? homeWords : siteWords;
  const [notice, setNotice] = useState(deleted ? `The ${one} is deleted.` : "");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [category, setCategory] = useState(only.category);
  const [tag, setTag] = useState(only.tag);
  const [deleting, setDeleting] = useState<ContentLine>();
  const [moving, startMove] = useTransition();

  const term = q.trim().toLowerCase();
  const list = rows.filter(
    (r) =>
      shows[show](r) &&
      (!category || r.category === category) &&
      (!tag || r.tags?.includes(tag)) &&
      [r.name, r.path, ...r.words].some((w) => w.toLowerCase().includes(term)),
  );
  const count = (s: Show) => rows.filter(shows[s]).length;
  const on = rows.filter(shows.on);
  const lacking = on.filter(shows.gaps).length;
  const categories = [
    ...new Set(rows.flatMap((r) => (r.category ? [r.category] : []))),
  ].sort();
  // Places count in the whole list
  const narrowed = list.length < rows.length;
  const pick = (s: Show) => setShow(show === s ? "all" : s);

  const line = (r: ContentLine) => {
    const at = rows.indexOf(r);
    const arrows = [
      { dir: "up", Icon: ArrowUp, end: at === 0 },
      { dir: "down", Icon: ArrowDown, end: at === rows.length - 1 },
    ] as const;
    return (
      <ListLine
        key={r.id}
        href={`${admin}/${r.id}`}
        title={r.name}
        tile={
          <span
            aria-hidden="true"
            className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f3eeed] text-center text-[11px] leading-tight text-[#6d4a45] @[46rem]:h-12 @[46rem]:w-[4.75rem]"
          >
            {r.cover ? (
              <Thumb
                src={r.cover}
                width={220}
                className={slides ? "p-0.5" : "object-cover"}
              />
            ) : slides ? (
              "No photo"
            ) : (
              "No cover"
            )}
          </span>
        }
        label={r.published ? words.on : words.off}
        tone={r.published ? "green" : "amber"}
        detail={short(r.detail)}
        more={
          r.missing.length ? (
            <p className="mt-1 text-[13px] text-amber-800">
              Missing: {r.missing.join(", ").toLowerCase()}
            </p>
          ) : null
        }
        amount={r.amount}
        when={r.when}
      >
        {r.published ? (
          <a
            href={r.path}
            target="_blank"
            rel="noopener"
            className={lineAction}
            title={words.see}
            aria-label={`${words.see}: ${r.name}`}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        ) : (
          <LineGap />
        )}
        <Link
          href={`${admin}/${r.id}`}
          className={lineAction}
          title="Edit"
          aria-label={`Edit ${r.name}`}
        >
          <Pencil className="size-4" aria-hidden="true" />
        </Link>
        {kind !== "posts"
          ? arrows.map(({ dir, Icon, end }) => (
              <button
                key={dir}
                type="button"
                disabled={moving || end || narrowed}
                onClick={() =>
                  startMove(async () => {
                    const res = await answered(() =>
                      kind === "slides"
                        ? moveSlide(r.id, dir)
                        : moveContent(kind, r.id, dir),
                    )();
                    setNotice(res?.error ?? "");
                  })
                }
                className={cn(
                  lineAction,
                  "disabled:pointer-events-none disabled:opacity-30",
                )}
                title={`Move ${dir}`}
                aria-label={`Move ${r.name} ${dir}`}
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            ))
          : null}
        <LineMenu
          name={r.name}
          items={[
            ...(kind === "posts"
              ? [{ label: "Edit visually", site: `${admin}/${r.id}/visual` }]
              : []),
            {
              label: r.published ? words.hide : words.show,
              save: () => put(r.id, !r.published),
            },
            ...(canDelete
              ? [
                  {
                    label: "Delete…",
                    onSelect: () => setDeleting(r),
                    danger: true,
                  },
                ]
              : []),
          ]}
        />
      </ListLine>
    );
  };

  // Articles to finish come first; the others stay in the order of the website
  const drafts = order ? [] : list.filter(shows.draft);
  const others = order ? list : list.filter(shows.on);

  return (
    <>
      {notice ? <Notice text={notice} onClose={() => setNotice("")} /> : null}
      <FigureRow>
        <SplitCard
          label={words.on}
          count={on.length}
          what={what}
          parts={[
            {
              n: on.length - lacking,
              text: "complete",
              colour: "bg-[#f47230]",
            },
            {
              n: lacking,
              text: "with something missing",
              colour: "bg-white/55",
            },
          ]}
        />
        {lead}
        <FigureButton
          label={words.offs}
          n={count("draft")}
          note={words.waiting}
          none={words.none}
          pressed={show === "draft"}
          onClick={() => pick("draft")}
        />
        <FigureButton
          label="With something missing"
          n={count("gaps")}
          note={mostMissing(rows)}
          none="All are complete"
          pressed={show === "gaps"}
          onClick={() => pick("gaps")}
        />
      </FigureRow>

      <ListCard>
        <ListToolbar>
          <fieldset
            aria-label="Show"
            className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]"
          >
            {(
              [
                ["all", "All"],
                ["on", words.on],
                ["draft", words.offs],
              ] as const
            ).map(([s, label]) => (
              <ListTab
                key={s}
                label={label}
                count={count(s)}
                pressed={show === s}
                onClick={() => setShow(s)}
              />
            ))}
          </fieldset>
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            {tag ? (
              <button
                type="button"
                onClick={() => setTag(undefined)}
                className={cn(btn, "h-10 shrink-0")}
                aria-label={`Tag ${tag}: show all ${many}`}
              >
                Tag: {tag}
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <ListSearch value={q} onChange={setQ} label={`Search ${many}`} />
            {group && categories.length > 1 ? (
              <FilterMenu
                label={group}
                options={[
                  {
                    label: "All",
                    current: !category,
                    onSelect: () => setCategory(undefined),
                  },
                  ...categories.map((c) => ({
                    label: c,
                    current: c === category,
                    onSelect: () => setCategory(c),
                  })),
                ]}
              />
            ) : null}
            {tools}
            <Link href={`${admin}/new`} className={cn(primary, "shrink-0")}>
              <Plus className="size-4" aria-hidden="true" />
              {add}
            </Link>
          </div>
        </ListToolbar>
        {list.length ? (
          <div className="@container border-t border-border/60">
            {drafts.length ? (
              <LineGroup title="Drafts" count={drafts.length}>
                {drafts.map(line)}
              </LineGroup>
            ) : null}
            {others.length ? (
              <LineGroup
                title={order ?? "On the website, newest first"}
                count={others.length}
              >
                {others.map(line)}
              </LineGroup>
            ) : null}
          </div>
        ) : (
          <EmptyState
            title={rows.length ? `No ${many} match` : `No ${many} yet`}
            text={
              rows.length
                ? "Try another search or tab."
                : "Add the first one with the button above."
            }
          />
        )}
      </ListCard>

      {deleting ? (
        <DeleteDialog
          title={`Delete ${one}`}
          onClose={() => setDeleting(undefined)}
          onDelete={async () => {
            const result = await remove(deleting.id, true);
            if (result.error) return result;
            setNotice(`Deleted ${deleting.name}.`);
            setDeleting(undefined);
          }}
        >
          <div className="space-y-3 text-sm">
            <p>
              This permanently deletes <strong>{deleting.name}</strong> and the
              photos uploaded into it. It can&apos;t be undone.
              {deleting.published ? ` ${gone}` : ""}
            </p>
            {deleting.published ? (
              <p className="text-muted-foreground">
                {words.only} Choose “{words.hide}” in the same menu. You can put
                it back any time.
              </p>
            ) : null}
          </div>
        </DeleteDialog>
      ) : null}
    </>
  );
}
