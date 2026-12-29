// src/lib/admin/website/content-save.ts
// Saving, showing and deleting website content: articles, solutions, services, industries,
// activities and gallery albums all go through here. The "use server" files say what's
// special about each kind (its fields, its checks, what else links to it).
//
// Staff can do everything except delete, which is for admins only. Photos uploaded into a
// page are deleted from Cloudinary once no page of that kind uses them any more.
import { label } from "@/lib/catalog/labels";
import { TO_FIX } from "@/lib/forms/to-fix";
import "server-only";
import type { ContentStatus } from "@db/enums";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { toSlug } from "@/config/site";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { blockers, type Gap } from "@/lib/content/gaps";
import { sanitizePhotos } from "@/lib/content/photos";
import { imagesOf, type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { TOPIC_KINDS, topicNames } from "@/lib/content/topics";
import {
  createUploadTicket,
  folderPart,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import {
  type ContentKind,
  contentKinds,
  releaseContentImages,
} from "./content-images";
import {
  type ContentFormState,
  changedSince,
  fieldErrorsOf,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
} from "./content-schema";

/** How each kind is called, tagged and listed. */
const NAMES = {
  posts: { model: "post", word: "article", tag: "post" },
  solutions: { model: "solution", word: "solution area", tag: "solution" },
  services: { model: "service", word: "service", tag: "service" },
  industries: { model: "industry", word: "industry", tag: "industry" },
  activities: { model: "fieldActivity", word: "activity", tag: "activity" },
  gallery: { model: "galleryAlbum", word: "album", tag: null },
} as const;

type Row = Record<string, unknown> & { id: string };
type Columns = Record<string, boolean>;
/** The part of a table's client that every kind has in common. */
type Table = {
  findUnique(a: {
    where: { id: string };
    select: Columns;
  }): Promise<Row | null>;
  findFirst(a: object): Promise<{ id: string } | null>;
  aggregate(a: object): Promise<{ _max: { sortOrder: number | null } }>;
  create(a: object): Promise<{ id: string; updatedAt: Date }>;
  update(a: object): Promise<{ id: string; updatedAt: Date }>;
  delete(a: { where: { id: string } }): Promise<unknown>;
};
const tableOf = (kind: ContentKind, db: Db = prisma) =>
  db[NAMES[kind].model] as unknown as Table;

const gone = (kind: ContentKind) =>
  `This ${NAMES[kind].word} no longer exists.`;

/** Every photo a saved page uses: its cover, and those in its text or album. */
function photosIn(kind: ContentKind, row: Record<string, unknown>) {
  const { text, cover } = contentKinds[kind];
  return [
    ...(kind === "gallery"
      ? sanitizePhotos(row[text]).map((p) => p.url)
      : imagesOf(sanitizeDoc(row[text]))),
    ...(cover && row.coverImage ? [String(row.coverImage)] : []),
  ];
}
const photoColumns = (kind: ContentKind): Columns => ({
  [contentKinds[kind].text]: true,
  ...(contentKinds[kind].cover ? { coverImage: true } : {}),
});

type Listed = {
  slug: string;
  status: string;
  coverImage?: unknown;
  /** Of an article. */
  category?: unknown;
  tags?: unknown;
};
/** All that other pages show of an article (PostSummary): lists, menus and "Guide" cards. */
const LISTED = {
  title: true,
  excerpt: true,
  category: true,
  author: true,
  tags: true,
  readMinutes: true,
  publishedAt: true,
};
const listedColumns = (kind: ContentKind): Columns =>
  kind === "posts" ? LISTED : {};
const asListed = (x: Listed | null) =>
  x &&
  JSON.stringify(
    [...Object.keys(LISTED), "slug", "status", "coverImage"].map(
      (column) => (x as Record<string, unknown>)[column] ?? null,
    ),
  );

/**
 * Refreshes the pages that show it. `before` and `after` are null when it wasn't there, or
 * isn't any more. Every page's footer links to the services, and thousands of product pages
 * to an article, so those are refreshed only when that link or its picture changes. With
 * only its text changed, an article's own page is the only one that's made again.
 */
export function refreshContent(
  kind: ContentKind,
  before: Listed | null,
  after: Listed | null,
) {
  refresh();
  // Visitors never saw it: writing a draft makes no page again
  const live = [before, after].filter((x) => x?.status === "PUBLISHED");
  if (!live.length) return;

  const { tag } = NAMES[kind];
  const slugs = new Set([before, after].flatMap((x) => x?.slug ?? []));
  if (tag) for (const s of slugs) updateTag(`${tag}:${s}`);
  if (kind === "posts" && asListed(before) === asListed(after)) return;
  updateTag(kind);

  const shown = (x: Listed | null) =>
    x?.status === "PUBLISHED" ? `${x.slug} ${x.coverImage ?? ""}` : "";
  if (kind === "posts" && shown(before) !== shown(after))
    for (const s of slugs) updateTag(label.postCard(s));
  if (kind === "posts")
    for (const x of live as { category: string; tags: string[] }[])
      for (const k of TOPIC_KINDS)
        for (const name of topicNames(k, x))
          updateTag(label.topic(k, toSlug(name)));
  const works = after?.status === "PUBLISHED" && after.slug === before?.slug;
  if (kind === "services" && before?.status === "PUBLISHED" && !works)
    updateTag(label.frame);
}

/* ---------------------------------------------------------------- photos */

/** Signed ticket for uploading a photo into sirc/{kind}/{page}. */
export async function contentTicket(
  kind: ContentKind,
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const { folder } = contentKinds[kind];
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: `${folder}/${name}`,
      name,
      tags: [folder.slice(folder.lastIndexOf("/") + 1)],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Photos uploaded in the editor but never saved into a page. */
export async function discardContentImages(
  kind: ContentKind,
  urls: string[],
  max = 30,
) {
  await requireStaff();
  await releaseContentImages(kind, urls.slice(0, max));
}

/* ------------------------------------------------------------------ save */

/** Something in the form stops the save. */
class Stop extends Error {
  constructor(readonly state: ContentFormState) {
    super(state.error);
  }
}
export function stop(error: string): never {
  throw new Stop({ error });
}
/** The same, said at one field. */
export function stopAt(field: string, message: string): never {
  throw new Stop({ error: TO_FIX, fieldErrors: { [field]: message } });
}

/** The text of the rich-text editor. */
export function readText(json: string, what: string): RichDoc {
  try {
    return sanitizeDoc(JSON.parse(json || "null"));
  } catch {
    stop(`${what} couldn't be read. Please try again.`);
  }
}

type Posted = {
  id?: string;
  slug?: string;
  intent: string;
  updatedAt?: string;
};
type Before<K extends string> = {
  status: ContentStatus;
  slug: string;
  updatedAt: Date;
} & Record<K, unknown>;

export async function saveContent<
  S extends z.ZodType<Posted>,
  K extends string = never,
>(
  kind: ContentKind,
  formData: FormData,
  page: {
    schema: S;
    /** Fields that can be there more than once. */
    repeated?: string[];
    titleOf: (v: z.output<S>) => string;
    /** A web address as an example: "oil-gas". */
    example: string;
    /** Columns `data` compares with. */
    compare?: readonly K[];
    /** Reads and checks the fields of this kind: the columns to save, and what's missing. */
    data: (
      v: z.output<S>,
      before: Before<K> | null,
      status: ContentStatus,
    ) => Promise<{ data: object; missing: Gap[] }>;
    /** When the web address changed: keep links to it working. */
    renamed?: (tx: Db, from: string, to: string) => Promise<void>;
    /** Kinds that show this one, refreshed when its address changed. */
    linkedFrom?: ContentKind[];
  },
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const { word } = NAMES[kind];
  const table = tableOf(kind);
  let saved: { id: string; updatedAt: Date };
  let done: ContentFormState;
  let isNew = false;
  try {
    const parsed = page.schema.safeParse(
      singleFields(formData, page.repeated ?? []),
    );
    if (!parsed.success)
      return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
    const v = parsed.data;
    const id = v.id || undefined;
    isNew = !id;

    const slug = toSlug(v.slug || page.titleOf(v));
    if (!SLUG.test(slug))
      stopAt("slug", `Use letters, numbers and dashes, e.g. ${page.example}`);

    const before = id
      ? ((await table.findUnique({
          where: { id },
          select: {
            status: true,
            slug: true,
            updatedAt: true,
            ...photoColumns(kind),
            ...listedColumns(kind),
            ...Object.fromEntries((page.compare ?? []).map((c) => [c, true])),
          },
        })) as (Before<K> & Row) | null)
      : null;
    if (id && !before) stop(gone(kind));
    const changed = before && changedSince(v.updatedAt, before.updatedAt);
    if (changed) stop(changed);

    const status = nextStatus(v.intent, before?.status);
    const { data: columns, missing } = await page.data(v, before, status);
    // On the website it needs everything a visitor sees first
    const needed = blockers(missing);
    if (status === "PUBLISHED" && Object.keys(needed).length)
      return {
        error: "Add the missing parts before publishing.",
        fieldErrors: needed,
      };

    const taken = await table.findFirst({
      where: { slug, ...(id ? { NOT: { id } } : {}) },
      select: { id: true },
    });
    if (taken) stopAt("slug", `Another ${word} already uses this web address`);

    const data = { ...columns, slug, status, updatedById: staff.id };
    const select = { id: true, updatedAt: true };
    const renamedFrom = before && before.slug !== slug ? before.slug : null;
    if (id) {
      saved = await prisma.$transaction(async (tx) => {
        const row = await tableOf(kind, tx).update({
          where: { id },
          data,
          select,
        });
        if (renamedFrom) await page.renamed?.(tx, renamedFrom, slug);
        return row;
      });
    } else {
      // New ones go to the end; articles go by date
      const last =
        kind === "posts"
          ? null
          : await table.aggregate({ _max: { sortOrder: true } });
      saved = await table.create({
        data: {
          ...data,
          ...(last ? { sortOrder: (last._max.sortOrder ?? 0) + 1 } : {}),
          createdById: staff.id,
        },
        select,
      });
    }

    // Photos taken out, or a replaced cover, are deleted
    if (before) {
      const now = new Set(photosIn(kind, data));
      await releaseContentImages(
        kind,
        photosIn(kind, before).filter((u) => !now.has(u)),
      );
    }
    if (renamedFrom) for (const k of page.linkedFrom ?? []) updateTag(k);
    refreshContent(kind, before, data);
    done = {
      ok: true,
      saved: savedKindOf(v.intent, status),
      slug,
      updatedAt: saved.updatedAt.toISOString(),
    };
  } catch (e) {
    if (e instanceof Stop) return e.state;
    throw e;
  }
  if (isNew)
    redirect(
      `/admin/${kind}/${saved.id}${formData.get("screen") === "visual" ? "/visual" : ""}?created=1`,
    );
  return done;
}

/* ------------------------------------------------------- show and delete */

/** Puts a page on the website or takes it off, from the list. */
export async function showContent<K extends string>(
  kind: ContentKind,
  id: string,
  on: boolean,
  columns: readonly K[],
  /** What it still lacks. */
  missing: (row: Record<K, unknown>) => Gap[],
  /** More to change when it goes on the website. */
  also?: (row: Record<K, unknown>) => object,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const table = tableOf(kind);
  const row = (await table.findUnique({
    where: { id },
    select: {
      slug: true,
      status: true,
      ...Object.fromEntries(columns.map((c) => [c, true])),
      ...(contentKinds[kind].cover ? { coverImage: true } : {}),
      ...listedColumns(kind),
    },
  })) as (Row & Record<K, unknown> & Listed) | null;
  if (!row) return { error: gone(kind) };
  const [first] = Object.values(blockers(missing(row)));
  if (on && first) return { error: `${first}.` };
  await table.update({
    where: { id },
    data: {
      status: on ? "PUBLISHED" : "DRAFT",
      ...(on ? also?.(row) : {}),
      updatedById: staff.id,
    },
  });
  refreshContent(kind, row, { ...row, status: on ? "PUBLISHED" : "DRAFT" });
  return {};
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteContent(
  kind: ContentKind,
  id: string,
  stay: boolean,
): Promise<{ error?: string }> {
  await requireAdmin();
  const table = tableOf(kind);
  const row = (await table.findUnique({
    where: { id },
    select: {
      slug: true,
      status: true,
      ...photoColumns(kind),
      ...listedColumns(kind),
    },
  })) as (Row & Listed) | null;
  if (!row) return { error: gone(kind) };
  await table.delete({ where: { id } });
  await releaseContentImages(kind, photosIn(kind, row));
  refreshContent(kind, row, null);
  if (stay) return {};
  redirect(`/admin/${kind}?deleted=1`);
}
