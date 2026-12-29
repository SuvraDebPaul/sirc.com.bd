// src/app/api/products/[...list]/route.ts
// A whole product list as data, for lists too long to send with their page:
//   /api/products/category/electrical
//   /api/products/category/electrical/clamp-meters
//   /api/products/brand/fluke
// Built ahead, and again when the catalogue changes.
import {
  getBrandProducts,
  getBrands,
  getCategories,
  getCategoryProducts,
} from "@/lib/catalog/data";
import { LIST_STEP } from "@/lib/catalog/listing";

export async function generateStaticParams() {
  const [tree, brands] = await Promise.all([getCategories(), getBrands()]);
  const lists = [
    ...tree.map((c) => ({ count: c.count, list: ["category", c.slug] })),
    ...tree.flatMap((c) =>
      c.children.map((s) => ({
        count: s.count,
        list: ["category", c.slug, s.slug],
      })),
    ),
    ...brands.map((b) => ({ count: b.count, list: ["brand", b.slug] })),
  ];
  return lists
    .filter((l) => l.count > 2 * LIST_STEP)
    .map(({ list }) => ({ list }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/products/[...list]">,
) {
  const [kind, slug, sub, ...more] = (await params).list;
  const products =
    !slug || more.length
      ? []
      : kind === "category"
        ? await getCategoryProducts(slug, sub)
        : kind === "brand" && !sub
          ? await getBrandProducts(slug)
          : [];
  return products.length
    ? Response.json(products)
    : Response.json({ error: "No such list" }, { status: 404 });
}
