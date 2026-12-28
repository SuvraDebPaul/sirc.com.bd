// src/app/(dashboard)/admin/products/page.tsx
import { Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Catalogue, Loading } from "@/components/admin/overview";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn, input, primary, successNotice } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import {
  EmptyState,
  ListCard,
  PageHeader,
  Pagination,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatAgo, formatDateTime } from "@/lib/admin/format";
import {
  productStatuses,
  productStatusName,
  stockStatusName,
} from "@/lib/admin/labels";
import {
  getProductOptions,
  listProducts,
  PRODUCT_NEEDS,
} from "@/lib/admin/products";
import { getCatalogueHealth } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function ProductsPage(props: Props) {
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        section="/admin/products"
        title="Products"
        description="Everything in the catalogue, including drafts."
        actions={
          <Link href="/admin/products/new" className={primary}>
            <Plus className="size-4" aria-hidden="true" />
            Add product
          </Link>
        }
      />
      <div className="mb-5">
        <Suspense fallback={<Loading className="h-20" />}>
          <Health />
        </Suspense>
      </div>
      {/* Session and searchParams are read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton list />}>
        <ProductsView {...props} />
      </Suspense>
    </div>
  );
}

async function Health() {
  return <Catalogue c={await getCatalogueHealth()} />;
}

async function ProductsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const category = one(sp.category) || undefined;
  const brand = one(sp.brand) || undefined;
  const [data, options] = await Promise.all([
    listProducts({
      status: one(sp.status),
      q,
      category,
      brand,
      need: one(sp.need),
      page: one(sp.page),
    }),
    getProductOptions(),
  ]);
  const now = Date.now();
  const filtered = Boolean(q || category || brand || data.status || data.need);
  const deleted = one(sp.deleted) === "1";

  return (
    <>
      {deleted ? <p className={successNotice}>Product deleted.</p> : null}

      <ListCard>
        <div className="space-y-3 p-3">
          <StatusTabs
            base="/admin/products"
            statuses={productStatuses}
            names={productStatusName}
            counts={data.counts}
            current={data.status}
            q={q}
          />
          {/* Plain GET form: filters live in the URL, so a filtered list can be shared */}
          <search>
            <form
              action="/admin/products"
              className="flex flex-wrap items-center gap-2"
            >
              {data.status ? (
                <input type="hidden" name="status" value={data.status} />
              ) : null}
              <span className="relative flex min-w-48 flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Name, model or SKU"
                  aria-label="Search products"
                  className={cn(input, "pl-9")}
                />
              </span>
              <select
                name="category"
                defaultValue={category ?? ""}
                aria-label="Category"
                className={cn(input, "w-auto max-w-52 px-2")}
              >
                <option value="">All categories</option>
                {options.categories.map((c) =>
                  c.children.length ? (
                    <optgroup key={c.id} label={c.name}>
                      <option value={c.id}>All {c.name}</option>
                      {c.children.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ),
                )}
              </select>
              <select
                name="brand"
                defaultValue={brand ?? ""}
                aria-label="Brand"
                className={cn(input, "w-auto max-w-48 px-2")}
              >
                <option value="">All brands</option>
                {options.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                name="need"
                defaultValue={data.need ?? ""}
                aria-label="Needs attention"
                className={cn(input, "w-auto px-2")}
              >
                <option value="">Any condition</option>
                {Object.entries(PRODUCT_NEEDS).map(([value, n]) => (
                  <option key={value} value={value}>
                    {n.label}
                  </option>
                ))}
              </select>
              <button type="submit" className={cn(btn, "h-10 px-4")}>
                Filter
              </button>
              {filtered ? (
                <Link
                  href="/admin/products"
                  className="inline-flex h-10 items-center px-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  Clear
                </Link>
              ) : null}
            </form>
          </search>
        </div>

        {data.rows.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col" className="text-right">
                  Price
                </th>
                <th scope="col">Stock</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p) => {
                const img = p.images[0]?.url;
                return (
                  <tr key={p.id} className="relative">
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
                          {img ? <Thumb src={img} className="p-0.5" /> : null}
                        </span>
                        <span className="min-w-0">
                          <Link
                            href={`/admin/products/${p.id}`}
                            className="line-clamp-2 font-medium after:absolute after:inset-0 hover:text-primary"
                          >
                            {p.name}
                          </Link>
                          <span className="block text-xs text-muted-foreground">
                            {[p.brand?.name, p.model, p.sku && `SKU ${p.sku}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="text-muted-foreground">
                      {p.category.parent ? `${p.category.parent.name} › ` : ""}
                      {p.category.name}
                    </td>
                    <td className="text-right whitespace-nowrap tabular-nums">
                      {p.priceMode === "FIXED" && p.price ? (
                        formatPrice(p.price)
                      ) : (
                        <span className="text-muted-foreground">
                          On request
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {stockStatusName[p.stockStatus]}
                    </td>
                    <td>
                      <StatusBadge
                        status={p.status}
                        label={productStatusName[p.status]}
                      />
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      <time
                        dateTime={p.updatedAt.toISOString()}
                        title={formatDateTime(p.updatedAt)}
                      >
                        {formatAgo(p.updatedAt, now)}
                      </time>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
        ) : (
          <EmptyState
            title={filtered ? "No products match" : "No products yet"}
            text={
              filtered
                ? "Try another search or filter."
                : "Add your first product."
            }
          />
        )}

        <Pagination
          base="/admin/products"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status: data.status, q, category, brand, need: data.need }}
        />
      </ListCard>
    </>
  );
}
