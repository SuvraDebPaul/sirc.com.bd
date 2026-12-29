// tests/catalogue/brands-categories.test.ts
// Brands and categories: adding, hiding, order, moving and deleting.
import { tags } from "next/cache";
import { who } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { check as t, test } from "../helpers";

test(async () => {
  const T = await import("@/lib/admin/catalogue/taxonomy");
  const A = await import("@/lib/admin/catalogue/taxonomy-actions");
  const b0 = await T.listBrands();
  const c0 = await T.listCategoryTree();
  // counts against plain SQL
  const [r] = await prisma.$queryRaw<
    any[]
  >`select count(*)::int n,count(*) filter (where "brandId" is null)::int nb from products`;
  t(
    "brand counts",
    b0.rows.reduce((n, b) => n + b.products, 0) + b0.unbranded === r.n &&
      b0.unbranded === r.nb,
    [r, b0.unbranded],
  );
  t(
    "category counts",
    c0.tree.reduce((n, c) => n + c.totalProducts, 0) === r.n,
  );
  const fl = b0.rows.find((b) => b.name === "Fluke")!;
  const [q] = await prisma.$queryRaw<
    any[]
  >`select count(distinct i."quotationId")::int n from quotation_items i join products p on p.id=i."productId" where p."brandId"=${fl.id}`;
  t("quoted count", q.n === fl.quoted, [q, fl]);
  console.log(
    "Fluke",
    fl.products,
    fl.live,
    "stock records",
    fl.stocked,
    "quoted",
    fl.quoted,
    "invoiced",
    fl.invoiced,
  );
  // hide and show
  who.role = "STAFF";
  t(
    "staff hides",
    !(await A.showOnWebsite("brand", fl.id, false)).error &&
      !(await prisma.brand.findUnique({ where: { id: fl.id } }))?.isActive,
  );
  t("website refreshed", (tags as any).has("catalog"));
  await A.showOnWebsite("brand", fl.id, true);
  t(
    "shown again",
    (await prisma.brand.findUnique({ where: { id: fl.id } }))?.isActive,
  );
  t(
    "unknown id explained",
    (await A.showOnWebsite("category", "nope", false)).error,
  );
  t(
    "staff can't delete",
    await A.deleteBrand(fl.id, "Fluke").then(
      () => false,
      () => true,
    ),
  );
  who.role = "ADMIN";
  const sb = b0.rows.find((b) => b.stocked)!;
  const res = await A.deleteBrand(sb.id, sb.name);
  t(
    "brand with stock stays, with a reason",
    /stock records/.test(res.error ?? "") &&
      (await prisma.brand.count({ where: { id: sb.id } })) === 1,
    res,
  );
  console.log(" ", `${sb.name}:`, res.error);
  const sc = c0.tree.find((c) => c.totalStocked)!;
  const rc = await A.deleteCategory(sc.id, sc.name);
  t(
    "category with stock stays",
    /stock records/.test(rc.error ?? "") &&
      (await prisma.category.count({ where: { id: sc.id } })) === 1,
    rc,
  );
  const free = b0.rows
    .filter((b) => !b.stocked && b.products)
    .sort((a, b) => a.products - b.products)[0];
  t("wrong name refused", (await A.deleteBrand(free.id, "x")).error);
  const d = await A.deleteBrand(free.id, free.name.toLowerCase());
  t(
    "brand without stock goes with its products",
    d.ok &&
      d.products === free.products &&
      (await prisma.product.count({ where: { brandId: free.id } })) === 0,
    d,
  );
  const sub = c0.tree
    .flatMap((c) => c.children)
    .find((c) => !c.stocked && c.products)!;
  const ds = await A.deleteCategory(sub.id, sub.name);
  t("subcategory goes", ds.ok && ds.products === sub.products, ds);
  // add, edit, order
  const save = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return A.saveCategory({}, f);
  };
  const top = c0.tree[2];
  const n = await save({
    name: "Test Group",
    slug: "",
    parentId: top.id,
    isActive: "on",
    description: "",
  });
  t(
    "subcategory added at the end",
    n.ok &&
      (await T.listCategoryTree()).tree
        .find((c) => c.id === top.id)
        ?.children.at(-1)?.name === "Test Group",
    n,
  );
  const same = await save({
    name: "test group",
    parentId: top.id,
    isActive: "on",
  });
  t("same name refused", same.fieldErrors?.name, same);
  const e = await save({
    id: top.id,
    name: top.name,
    slug: top.slug,
    parentId: "",
    isActive: "on",
    icon: "",
    description: "Intro line.\n\n## Heading\n\nGuide text.",
  });
  const { splitDescription } = await import("@/lib/catalog/copy");
  const sd = splitDescription(
    (await prisma.category.findUnique({ where: { id: top.id } }))?.description,
  );
  t(
    "introduction and guide kept apart",
    e.ok && sd.intro === "Intro line." && sd.guide.length === 2,
    sd,
  );
  await A.moveCategory(top.id, "up");
  t("moved up", (await T.listCategoryTree()).tree[1].id === top.id);
});
