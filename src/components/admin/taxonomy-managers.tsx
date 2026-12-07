// src/components/admin/taxonomy-managers.tsx
// The Categories and Brands pages: lists with add, edit, reorder and (admins) delete.
"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState, useTransition } from "react";
import { categoryIcon } from "@/config/category-icons";
import type { BrandRow, CategoryTreeRow } from "@/lib/admin/taxonomy";
import { moveCategory } from "@/lib/admin/taxonomy-actions";
import { cn } from "@/lib/utils";
import { btn, input, primary } from "./styles";
import { BrandDialog, CategoryDialog, DeleteDialog } from "./taxonomy-forms";
import { thumbUrl } from "./thumb";

const icon =
  "grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

const count = (n: number) => n.toLocaleString("en-IN");

function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <output className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-600/20 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
      {text}
      <button
        type="button"
        onClick={onClose}
        className="text-emerald-700 hover:underline"
      >
        Dismiss
      </button>
    </output>
  );
}

function Hidden() {
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-border ring-inset">
      Hidden
    </span>
  );
}

/* ------------------------------------------------------------ categories */

type CategoryDialogState =
  | { type: "new"; parentId: string | null }
  | { type: "edit"; row: CategoryTreeRow | CategoryTreeRow["children"][number] }
  | {
      type: "delete";
      row: CategoryTreeRow | CategoryTreeRow["children"][number];
    }
  | null;

export function CategoryManager({
  tree,
  canDelete,
}: {
  tree: CategoryTreeRow[];
  canDelete: boolean;
}) {
  const [dialog, setDialog] = useState<CategoryDialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [moving, startMove] = useTransition();
  const close = useCallback(() => setDialog(null), []);
  const parents = useMemo(
    () => tree.map((t) => ({ id: t.id, name: t.name })),
    [tree],
  );

  const saved = useCallback(
    (name: string, isNew: boolean, parentId: string | null) => {
      setDialog(null);
      setNotice(isNew ? `Added ${name}.` : `Saved ${name}.`);
      if (parentId) setOpen((s) => new Set(s).add(parentId));
    },
    [],
  );

  const move = (id: string, dir: "up" | "down") =>
    startMove(async () => {
      await moveCategory(id, dir);
    });

  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rowActions = (
    row: CategoryTreeRow | CategoryTreeRow["children"][number],
    i: number,
    total: number,
  ) => (
    <span className="flex shrink-0 items-center">
      <button
        type="button"
        disabled={moving || i === 0}
        onClick={() => move(row.id, "up")}
        aria-label={`Move ${row.name} up`}
        title="Move up"
        className={icon}
      >
        <ArrowUp className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={moving || i === total - 1}
        onClick={() => move(row.id, "down")}
        aria-label={`Move ${row.name} down`}
        title="Move down"
        className={icon}
      >
        <ArrowDown className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setDialog({ type: "edit", row })}
        aria-label={`Edit ${row.name}`}
        title="Edit"
        className={icon}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>
      {canDelete ? (
        <button
          type="button"
          onClick={() => setDialog({ type: "delete", row })}
          aria-label={`Delete ${row.name}`}
          title="Delete"
          className={cn(icon, "hover:bg-destructive/10 hover:text-destructive")}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  );

  const productsLink = (id: string, n: number) => (
    <Link
      href={`/admin/products?category=${id}`}
      className="text-muted-foreground tabular-nums hover:text-primary hover:underline"
    >
      {count(n)} product{n === 1 ? "" : "s"}
    </Link>
  );

  return (
    <>
      {notice ? <Notice text={notice} onClose={() => setNotice(null)} /> : null}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {tree.length} categories ·{" "}
          {tree.reduce((n, t) => n + t.children.length, 0)} sub-categories. The
          order here is the order on the website.
        </p>
        <button
          type="button"
          onClick={() => setDialog({ type: "new", parentId: null })}
          className={cn(primary, "h-9 px-4")}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add category
        </button>
      </div>

      <ul className="space-y-2">
        {tree.map((top, i) => {
          const expanded = open.has(top.id);
          const TopIcon = categoryIcon(top.slug, top.icon);
          return (
            <li
              key={top.id}
              className="rounded-2xl border bg-background shadow-xs"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:flex-nowrap">
                <button
                  type="button"
                  onClick={() => toggle(top.id)}
                  aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left hover:text-primary"
                >
                  <ChevronRight
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform",
                      expanded && "rotate-90",
                    )}
                    aria-hidden="true"
                  />
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <TopIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {top.name}
                      {!top.isActive ? <Hidden /> : null}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      /{top.slug} · {top.children.length} sub-categor
                      {top.children.length === 1 ? "y" : "ies"}
                    </span>
                  </span>
                </button>
                <span className="ml-7 text-sm sm:ml-0">
                  {productsLink(top.id, top.totalProducts)}
                </span>
                {rowActions(top, i, tree.length)}
              </div>

              {expanded ? (
                <div className="border-t bg-muted/20 px-3 py-2">
                  {top.children.length ? (
                    <ul className="divide-y">
                      {top.children.map((sub, j) => (
                        <li
                          key={sub.id}
                          className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-7 sm:flex-nowrap"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                              {sub.name}
                              {!sub.isActive ? <Hidden /> : null}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              /{top.slug}/{sub.slug}
                            </span>
                          </span>
                          <span className="text-sm">
                            {productsLink(sub.id, sub.products)}
                          </span>
                          {rowActions(sub, j, top.children.length)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-2 pl-7 text-sm text-muted-foreground">
                      No sub-categories yet.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 py-2 pl-7">
                    <button
                      type="button"
                      onClick={() =>
                        setDialog({ type: "new", parentId: top.id })
                      }
                      className={btn}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Add sub-category
                    </button>
                    <Link
                      href={`/category/${top.slug}`}
                      target="_blank"
                      className={btn}
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                      View on site
                    </Link>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {dialog?.type === "new" ? (
        <CategoryDialog
          parents={parents}
          parentId={dialog.parentId}
          onClose={close}
          onSaved={(item) => saved(item.name, true, item.parentId)}
        />
      ) : null}
      {dialog?.type === "edit" ? (
        <CategoryDialog
          category={{
            id: dialog.row.id,
            name: dialog.row.name,
            slug: dialog.row.slug,
            description: dialog.row.description,
            icon: dialog.row.icon,
            isActive: dialog.row.isActive,
            parentId: dialog.row.parentId,
            hasChildren:
              "children" in dialog.row && dialog.row.children.length > 0,
          }}
          parents={parents}
          onClose={close}
          onSaved={(item) => saved(item.name, false, item.parentId)}
        />
      ) : null}
      {dialog?.type === "delete" ? (
        <DeleteDialog
          kind={dialog.row.parentId ? "sub-category" : "category"}
          item={dialog.row}
          products={
            "totalProducts" in dialog.row
              ? dialog.row.totalProducts
              : dialog.row.products
          }
          subcategories={
            "children" in dialog.row ? dialog.row.children.length : 0
          }
          slides={
            "totalSlides" in dialog.row
              ? dialog.row.totalSlides
              : dialog.row.slides
          }
          onClose={close}
          onDeleted={(message) => {
            setDialog(null);
            setNotice(message);
          }}
        />
      ) : null}
    </>
  );
}

/* ---------------------------------------------------------------- brands */

type BrandDialogState =
  | { type: "new" }
  | { type: "edit"; row: BrandRow }
  | { type: "delete"; row: BrandRow }
  | null;

export function BrandManager({
  rows,
  canDelete,
}: {
  rows: BrandRow[];
  canDelete: boolean;
}) {
  const [dialog, setDialog] = useState<BrandDialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const close = useCallback(() => setDialog(null), []);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term
      ? rows.filter(
          (r) => r.name.toLowerCase().includes(term) || r.slug.includes(term),
        )
      : rows;
  }, [rows, q]);

  return (
    <>
      {notice ? <Notice text={notice} onClose={() => setNotice(null)} /> : null}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${rows.length} brands`}
            aria-label="Search brands"
            className={cn(input, "pl-9")}
          />
        </div>
        <button
          type="button"
          onClick={() => setDialog({ type: "new" })}
          className={cn(primary, "ml-auto h-9 px-4")}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add brand
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-background shadow-xs">
        <table className="w-full min-w-[34rem] text-left text-sm [&_td]:px-4 [&_td]:py-2.5 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase [&_thead]:border-b [&_thead]:bg-muted/40 [&_tbody_tr]:border-b [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-muted/30">
          <thead>
            <tr>
              <th scope="col">Brand</th>
              <th scope="col" className="text-right">
                Products
              </th>
              <th scope="col" className="w-0">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((b) => (
              <tr key={b.id}>
                <td>
                  <span className="flex items-center gap-3">
                    <span className="grid h-9 w-14 shrink-0 place-items-center overflow-hidden rounded-md border bg-white p-1">
                      {b.logoUrl ? (
                        // biome-ignore lint/performance/noImgElement: admin preview of any image source
                        <img
                          src={thumbUrl(b.logoUrl, 112)}
                          alt=""
                          loading="lazy"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          No logo
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-medium">
                        {b.name}
                        {!b.isActive ? <Hidden /> : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        /brand/{b.slug}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="text-right">
                  <Link
                    href={`/admin/products?brand=${b.id}`}
                    className="text-muted-foreground tabular-nums hover:text-primary hover:underline"
                  >
                    {count(b.products)}
                  </Link>
                </td>
                <td>
                  <span className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setDialog({ type: "edit", row: b })}
                      aria-label={`Edit ${b.name}`}
                      title="Edit"
                      className={icon}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => setDialog({ type: "delete", row: b })}
                        aria-label={`Delete ${b.name}`}
                        title="Delete"
                        className={cn(
                          icon,
                          "hover:bg-destructive/10 hover:text-destructive",
                        )}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </span>
                </td>
              </tr>
            ))}
            {!shown.length ? (
              <tr>
                <td
                  colSpan={3}
                  className="py-10 text-center text-muted-foreground"
                >
                  No brands match “{q}”.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {dialog?.type === "new" ? (
        <BrandDialog
          onClose={close}
          onSaved={(item) => {
            setDialog(null);
            setNotice(`Added ${item.name}.`);
          }}
        />
      ) : null}
      {dialog?.type === "edit" ? (
        <BrandDialog
          brand={dialog.row}
          onClose={close}
          onSaved={(item) => {
            setDialog(null);
            setNotice(`Saved ${item.name}.`);
          }}
        />
      ) : null}
      {dialog?.type === "delete" ? (
        <DeleteDialog
          kind="brand"
          item={dialog.row}
          products={dialog.row.products}
          slides={dialog.row.slides}
          onClose={close}
          onDeleted={(message) => {
            setDialog(null);
            setNotice(message);
          }}
        />
      ) : null}
    </>
  );
}
