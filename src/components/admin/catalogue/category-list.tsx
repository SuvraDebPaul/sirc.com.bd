// src/components/admin/catalogue/category-list.tsx
// The Categories page: how many there are and what's missing, then every category in the
// order of the website, opening to its subcategories. Adding, editing and deleting open
// over the list.
"use client";

import { ArrowDown, ArrowUp, ChevronDown, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineGroup,
  LineStep,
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
import { categoryIcon } from "@/config/category-icons";
import type {
  CategoryRow,
  CategoryTreeRow,
} from "@/lib/admin/catalogue/taxonomy";
import {
  moveCategory,
  showOnWebsite,
} from "@/lib/admin/catalogue/taxonomy-actions";
import { plural } from "@/lib/catalog/format";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";
import { CategoryDialog, DeleteDialog } from "./taxonomy-forms";

const num = (n: number) => n.toLocaleString("en-US");
const productsOf = (id: string) => `/admin/products?category=${id}`;
const isTop = (c: CategoryRow): c is CategoryTreeRow => "children" in c;

/** What each choice shows: the categories themselves, and which of their subcategories. */
const shows = {
  all: { label: "All", is: () => true },
  on: { label: "On the website", is: (c: CategoryRow) => c.isActive },
  hidden: { label: "Hidden", is: (c: CategoryRow) => !c.isActive },
  // Their page starts with a sentence made from the products until someone writes one
  plain: {
    label: "Without an introduction",
    is: (c: CategoryRow) => isTop(c) && !c.description,
  },
  empty: {
    label: "Without products",
    is: (c: CategoryRow) => !(isTop(c) ? c.totalProducts : c.products),
  },
  loose: {
    label: "With products in no subcategory",
    is: (c: CategoryRow) => isTop(c) && c.children.length > 0 && c.products > 0,
  },
};
type Show = keyof typeof shows;

type Open =
  | { type: "new"; parentId: string | null }
  | { type: "edit" | "delete"; row: CategoryRow }
  | undefined;

export function CategoryList({
  tree,
  canDelete,
}: {
  tree: CategoryTreeRow[];
  canDelete: boolean;
}) {
  const [open, setOpen] = useState<Open>();
  const [notice, setNotice] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [opened, setOpened] = useState<string[]>([]);
  const [moving, startMove] = useTransition();

  const every = tree.flatMap((t): CategoryRow[] => [t, ...t.children]);
  const count = (s: Show) => every.filter(shows[s].is).length;
  const term = q.trim().toLowerCase();
  const narrowed = Boolean(term) || show !== "all";
  const fits = (c: CategoryRow) =>
    shows[show].is(c) &&
    (c.name.toLowerCase().includes(term) || c.slug.includes(term));
  // A category stays for its own sake, or for the subcategories that fit
  const list = tree.flatMap((top) => {
    const children = narrowed ? top.children.filter(fits) : top.children;
    if (!fits(top)) return children.length ? [{ top, children }] : [];
    return [{ top, children: children.length ? children : top.children }];
  });

  const on = tree.filter((t) => t.isActive);
  const subs = tree.reduce((n, t) => n + t.children.length, 0);
  const written = on.filter((t) => t.description).length;
  const biggest = tree.toSorted((a, b) => b.totalProducts - a.totalProducts)[0];
  const products = tree.reduce((n, t) => n + t.totalProducts, 0);
  const loose = tree.filter(shows.loose.is);
  const empty = count("empty");

  const toggle = (id: string) =>
    setOpened((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const saved = (
    word: string,
    c: { name: string; parentId: string | null },
  ) => {
    const into = c.parentId;
    setOpen(undefined);
    setNotice(`${word} ${c.name}.`);
    if (into) setOpened((o) => (o.includes(into) ? o : [...o, into]));
  };
  const pick = (s: Show) => setShow(show === s ? "all" : s);

  /** Edit, move and "…", the same for a category and a subcategory. */
  const tools = (c: CategoryRow, siblings: CategoryRow[], path: string) => {
    const at = siblings.findIndex((s) => s.id === c.id);
    const move = (dir: "up" | "down") =>
      startMove(async () => {
        const res = await answered(moveCategory)(c.id, dir);
        setNotice(res.error ?? "");
      });
    const arrows = [
      { dir: "up", Icon: ArrowUp, end: at === 0 },
      { dir: "down", Icon: ArrowDown, end: at === siblings.length - 1 },
    ] as const;
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen({ type: "edit", row: c })}
          className={lineAction}
          title="Edit"
          aria-label={`Edit ${c.name}`}
        >
          <Pencil className="size-4" aria-hidden="true" />
        </button>
        {arrows.map(({ dir, Icon, end }) => (
          <button
            key={dir}
            type="button"
            // Places count in the whole list, which isn't in view now
            disabled={moving || end || narrowed}
            onClick={() => move(dir)}
            className={cn(
              lineAction,
              "disabled:pointer-events-none disabled:opacity-30",
            )}
            title={`Move ${dir}`}
            aria-label={`Move ${c.name} ${dir}`}
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
        <LineMenu
          name={c.name}
          items={[
            ...(isTop(c)
              ? [
                  {
                    label: "Add a subcategory",
                    onSelect: () => setOpen({ type: "new", parentId: c.id }),
                  },
                ]
              : []),
            ...(c.isActive
              ? [{ label: "See it on the website", site: path }]
              : []),
            {
              label: c.isActive
                ? "Hide from the website"
                : "Show on the website",
              save: () => showOnWebsite("category", c.id, !c.isActive),
            },
            ...(canDelete
              ? [
                  {
                    label: "Delete…",
                    onSelect: () => setOpen({ type: "delete", row: c }),
                    danger: true,
                  },
                ]
              : []),
          ]}
        />
      </>
    );
  };

  return (
    <>
      {notice ? <Notice text={notice} onClose={() => setNotice("")} /> : null}
      <FigureRow>
        <SplitCard
          label="On the website"
          count={on.length}
          what={[
            on.length === 1 ? "category" : "categories",
            plural(subs, "subcategory", "subcategories"),
          ].join(", ")}
          parts={[
            {
              n: written,
              text: "with an introduction",
              colour: "bg-[#f47230]",
            },
            { n: on.length - written, text: "without", colour: "bg-white/55" },
          ]}
        />
        <FigureLink
          href={biggest ? productsOf(biggest.id) : "/admin/products"}
          label="Most products"
          value={
            <span className="block max-w-full truncate">
              {biggest?.name ?? "None yet"}
            </span>
          }
          empty={!biggest}
        >
          {biggest
            ? `${num(biggest.totalProducts)} of ${plural(products, "product")}`
            : "Add a category first"}
        </FigureLink>
        <FigureButton
          label="Products in no subcategory"
          n={loose.reduce((n, t) => n + t.products, 0)}
          note={
            loose.length === 1
              ? `All in ${loose[0].name}`
              : `In ${num(loose.length)} categories`
          }
          none="All are in one"
          pressed={show === "loose"}
          onClick={() => pick("loose")}
        />
        <FigureButton
          label="Categories without products"
          n={empty}
          note="Their page on the website is empty"
          none="All have some"
          pressed={show === "empty"}
          onClick={() => pick("empty")}
        />
      </FigureRow>

      <ListCard>
        <ListToolbar>
          <fieldset
            aria-label="Show"
            className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]"
          >
            {(["all", "on", "hidden", "plain"] as const).map((s) => (
              <ListTab
                key={s}
                label={shows[s].label}
                count={count(s)}
                pressed={show === s}
                onClick={() => setShow(s)}
              />
            ))}
          </fieldset>
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <ListSearch value={q} onChange={setQ} label="Search categories" />
            <button
              type="button"
              onClick={() => setOpen({ type: "new", parentId: null })}
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add category
            </button>
          </div>
        </ListToolbar>
        {list.length ? (
          <div className="@container border-t border-border/60">
            <LineGroup
              title={
                show === "all"
                  ? "In the order of the website"
                  : shows[show].label
              }
              count={list.length}
            >
              {list.map(({ top, children }) => {
                const own = fits(top);
                // While searching, what was found is in view
                const shown = narrowed && !own ? true : opened.includes(top.id);
                return (
                  <CategoryLines
                    key={top.id}
                    top={top}
                    subs={children}
                    shown={shown}
                    onToggle={
                      narrowed && !own ? undefined : () => toggle(top.id)
                    }
                    onAdd={() => setOpen({ type: "new", parentId: top.id })}
                    tools={tools(top, tree, `/category/${top.slug}`)}
                    subTools={(s) =>
                      tools(s, top.children, `/category/${top.slug}/${s.slug}`)
                    }
                  />
                );
              })}
            </LineGroup>
          </div>
        ) : (
          <EmptyState
            title={tree.length ? "No categories match" : "No categories yet"}
            text={
              tree.length
                ? "Try another search or tab."
                : "Add the first one: every product sits in a category."
            }
          />
        )}
      </ListCard>

      {open?.type === "new" || open?.type === "edit" ? (
        <CategoryDialog
          category={
            open.type === "edit"
              ? {
                  ...open.row,
                  hasChildren: isTop(open.row) && open.row.children.length > 0,
                }
              : undefined
          }
          parentId={open.type === "new" ? open.parentId : undefined}
          parents={tree.map((t) => ({ id: t.id, name: t.name }))}
          onClose={() => setOpen(undefined)}
          onSaved={(c) => saved(open.type === "new" ? "Added" : "Saved", c)}
        />
      ) : open?.type === "delete" ? (
        <DeleteDialog
          kind={isTop(open.row) ? "category" : "subcategory"}
          item={open.row}
          {...(isTop(open.row)
            ? {
                products: open.row.totalProducts,
                stocked: open.row.totalStocked,
                slides: open.row.totalSlides,
                subcategories: open.row.children.length,
              }
            : {
                products: open.row.products,
                stocked: open.row.stocked,
                slides: open.row.slides,
              })}
          onClose={() => setOpen(undefined)}
          onDeleted={(text) => {
            setOpen(undefined);
            setNotice(text);
          }}
        />
      ) : null}
    </>
  );
}

/** A category, and its subcategories when it's open. */
function CategoryLines({
  top,
  subs,
  shown,
  onToggle,
  onAdd,
  tools,
  subTools,
}: {
  top: CategoryTreeRow;
  subs: CategoryRow[];
  shown: boolean;
  /** Absent while a search keeps it open. */
  onToggle?: () => void;
  onAdd: () => void;
  tools: React.ReactNode;
  subTools: (sub: CategoryRow) => React.ReactNode;
}) {
  const Icon = categoryIcon(top.slug, top.icon);
  const names = top.children.slice(0, 3).map((s) => s.name);
  const more = top.children.length - names.length;
  const listId = `subs-${top.id}`;
  return (
    <>
      <ListLine
        href={productsOf(top.id)}
        title={top.name}
        tile={
          // Its icon in the website's menus
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3eeed] text-[#6d4a45]"
          >
            <Icon className="size-[1.125rem]" />
          </span>
        }
        label={top.isActive ? "On the website" : "Hidden"}
        tone={top.isActive ? "green" : "gray"}
        detail={[
          `/category/${top.slug}`,
          !top.description && "no introduction yet",
        ]
          .filter(Boolean)
          .join(" · ")}
        more={
          top.children.length ? (
            <button
              type="button"
              onClick={onToggle}
              disabled={!onToggle}
              aria-expanded={shown}
              aria-controls={listId}
              className="-mx-1.5 mt-1 flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[13px] outline-none enabled:hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 text-muted-foreground transition-transform",
                  !shown && "-rotate-90",
                )}
                aria-hidden="true"
              />
              <span className="shrink-0 font-medium">
                {plural(top.children.length, "subcategory", "subcategories")}
              </span>
              {shown ? null : (
                <span className="truncate text-muted-foreground">
                  {names.join(", ")}
                  {more > 0 ? ` and ${more} more` : ""}
                </span>
              )}
            </button>
          ) : null
        }
        amount={plural(top.totalProducts, "product")}
        when={
          top.totalLive < top.totalProducts
            ? `${num(top.totalLive)} on the website`
            : null
        }
      >
        <LineStep
          href={top.totalProducts ? productsOf(top.id) : "/admin/products/new"}
          label={top.totalProducts ? "See products" : "Add a product"}
          title={top.name}
        />
        {tools}
      </ListLine>
      {shown && top.children.length ? (
        <li
          id={listId}
          className="mb-2 ml-8 border-l border-border/70 pl-3 @[46rem]:ml-8 @[46rem]:pl-6"
        >
          <ul>
            {subs.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-3 rounded-lg py-1 pr-3 pl-2 transition-colors hover:bg-[#f9f7f7]"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-x-3 text-sm @[46rem]:flex-row @[46rem]:items-center">
                  <Link
                    href={productsOf(s.id)}
                    className="rounded font-medium underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring @[46rem]:truncate"
                  >
                    {s.name}
                  </Link>
                  {s.isActive ? null : (
                    <span className="w-fit rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      Hidden
                    </span>
                  )}
                  <span className="text-[13px] whitespace-nowrap text-muted-foreground tabular-nums @[46rem]:ml-auto">
                    {plural(s.products, "product")}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-0.5">
                  {subTools(s)}
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onAdd}
            className={cn(btn, "mt-1.5 mb-1 ml-2 h-8 text-[13px]")}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add a subcategory
          </button>
        </li>
      ) : null}
    </>
  );
}
