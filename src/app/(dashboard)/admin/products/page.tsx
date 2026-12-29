// src/app/(dashboard)/admin/products/page.tsx
// Products: how many are on the website and what they still miss, then the list with its
// filters. Filters live in the URL, so a filtered list can be shared.

import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ProductFigures,
  ProductLines,
} from "@/components/admin/catalogue/product-list";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { ActionMenu } from "@/components/admin/shared/action-menu";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/shared/lists/list-page";
import { btn, primary, successNotice } from "@/components/admin/shared/styles";
import {
  getProductFigures,
  getProductOptions,
  listProducts,
  PRODUCT_NEEDS,
  PRODUCT_SHOWS,
  PRODUCT_SORTS,
} from "@/lib/admin/catalogue/products";
import { productStatuses, productStatusName } from "@/lib/admin/shared/labels";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const base = "/admin/products";

export default function ProductsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ProductsView {...props} />
    </Suspense>
  );
}

async function ProductsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const category = one(sp.category) || undefined;
  const brand = one(sp.brand) || undefined;
  const [figures, data, options] = await Promise.all([
    getProductFigures(),
    listProducts({
      status: one(sp.status),
      q,
      category,
      brand,
      show: one(sp.show),
      need: one(sp.need),
      sort: one(sp.sort),
      page: one(sp.page),
    }),
    getProductOptions(),
  ]);
  const { status, show, need } = data;
  const sort = data.sort === "changed" ? undefined : data.sort;
  const filters = { category, brand, show, need };
  const narrowed = Object.values(filters).some(Boolean);
  const now = { status, q, ...filters, sort };

  // The chosen category, or the one its subcategory is in
  const top = options.categories.find(
    (c) => c.id === category || c.children.some((s) => s.id === category),
  );
  /** A menu's choices, the first for everything. */
  const choices = (
    key: keyof typeof now,
    all: { label: string; value?: string },
    list: { label: string; value: string }[],
    chosen: string | undefined = now[key],
  ) =>
    [all, ...list].map((o) => ({
      label: o.label,
      href: hrefWith(base, { ...now, [key]: o.value }),
      current: o.value === chosen,
    }));
  const named = (o: Record<string, { label: string }>) =>
    Object.entries(o).map(([value, { label }]) => ({ label, value }));
  const byId = (list: { id: string; name: string }[]) =>
    list.map((o) => ({ label: o.name, value: o.id }));

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Products</h1>
      {one(sp.deleted) === "1" ? (
        <p className={successNotice}>Product deleted.</p>
      ) : null}
      <ProductFigures f={figures} show={show} need={need} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base={base}
            statuses={productStatuses}
            names={productStatusName}
            counts={figures.counts}
            current={status}
            q={q}
            keep={{ ...filters, sort }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action={base}
              q={q}
              status={status}
              keep={{ ...filters, sort }}
              placeholder="Name, model, SKU or brand"
            />
            <ActionMenu
              label="Excel"
              plus={false}
              className={cn(btn, "h-10 shrink-0 shadow-none")}
              items={[
                {
                  // What the list shows: its tab, filters and search
                  label:
                    status || q || narrowed
                      ? `Export these ${data.total.toLocaleString("en-US")}`
                      : "Export all products",
                  href: hrefWith(`${base}/export`, now),
                  download: true,
                  disabled: !data.total,
                },
                { label: "Import from Excel", href: `${base}/excel` },
              ]}
            />
            <Link href={`${base}/new`} className={cn(primary, "shrink-0")}>
              <Plus className="size-4" aria-hidden="true" />
              Add product
            </Link>
          </div>
        </ListToolbar>
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
          {/* On phones one row, moved sideways */}
          <div className="flex items-center gap-2 max-sm:-mx-3 max-sm:w-[calc(100%+1.5rem)] max-sm:overflow-x-auto max-sm:px-3 max-sm:py-1 max-sm:[scrollbar-width:none] sm:flex-wrap">
            <FilterMenu
              label="Category"
              options={choices(
                "category",
                { label: "All categories" },
                byId(options.categories),
                top?.id,
              )}
            />
            {top?.children.length ? (
              <FilterMenu
                label="Subcategory"
                options={choices(
                  "category",
                  { label: `All ${top.name}`, value: top.id },
                  byId(top.children),
                )}
              />
            ) : null}
            <FilterMenu
              label="Brand"
              options={choices(
                "brand",
                { label: "All brands" },
                byId(options.brands),
              )}
            />
            <FilterMenu
              label="Price and stock"
              options={choices(
                "show",
                { label: "Any price or stock" },
                named(PRODUCT_SHOWS),
              )}
            />
            <FilterMenu
              label="Missing"
              options={choices(
                "need",
                { label: "Complete or not" },
                named(PRODUCT_NEEDS),
              )}
            />
          </div>
          {narrowed ? (
            <Link
              href={hrefWith(base, { status, q, sort })}
              className="inline-flex h-10 items-center rounded-lg px-2.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              Clear filters
            </Link>
          ) : null}
          <div className="ml-auto flex items-center gap-3">
            {narrowed || q ? (
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {data.total.toLocaleString("en-US")} found
              </span>
            ) : null}
            <FilterMenu
              label={PRODUCT_SORTS.changed.label}
              options={Object.entries(PRODUCT_SORTS).map(([key, s]) => ({
                label: s.label,
                href: hrefWith(base, {
                  ...now,
                  sort: key === "changed" ? undefined : key,
                }),
                current: key === data.sort,
              }))}
            />
          </div>
        </div>

        {data.rows.length ? (
          <ProductLines
            rows={data.rows}
            sort={data.sort}
            today={dhakaToday()}
          />
        ) : (
          <EmptyState
            title={
              q || status || narrowed ? "No products match" : "No products yet"
            }
            text={
              q || status || narrowed
                ? "Try another search, tab or filter."
                : "Add your first product."
            }
          />
        )}

        <Pagination
          base={base}
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={now}
        />
      </ListCard>
    </div>
  );
}
