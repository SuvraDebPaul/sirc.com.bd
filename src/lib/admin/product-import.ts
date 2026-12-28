// src/lib/admin/product-import.ts
// Products to and from Excel (lib/catalog/sheet.ts has the layout). A row belongs to the
// product with its ID, else to the one with the same name, brand and model number, else it's
// a new product. Photos are never touched.
import "server-only";
import { toSlug } from "@/config/site";
import { requireStaff } from "@/lib/auth/session";
import { toFormData, toFormValues } from "@/lib/catalog/form";
import {
  shownName,
  shownProduct,
  shownSelect,
  tidyName,
} from "@/lib/catalog/naming";
import {
  changedFields,
  fieldErrorsOf,
  productData,
  readProductForm,
} from "@/lib/catalog/product-input";
import {
  categoryPath,
  type ListedProduct,
  type RowResult,
  readRow,
  type SheetRow,
  sameText,
  toLists,
} from "@/lib/catalog/sheet";
import { isUniqueClash } from "@/lib/forms/request-info";
import { prisma } from "@/lib/prisma";
import { getSalesSettings } from "@/lib/settings";
import { productStatusName } from "./labels";
import { logProduct, refreshStorefront, uniqueSlug } from "./product-save";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Brands and categories by name, for reading a file and for its drop-downs. */
export async function sheetNames() {
  const [brands, categories] = await Promise.all([
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.category.findMany({
      select: { id: true, name: true, parent: { select: { name: true } } },
    }),
  ]);
  return {
    brands,
    categories: categories
      .map((c) => ({ id: c.id, name: c.name, parent: c.parent?.name ?? null }))
      .sort((a, b) =>
        categoryPath(a.name, a.parent).localeCompare(
          categoryPath(b.name, b.parent),
        ),
      ),
  };
}

const same = (a: string | null | undefined, b: string | null | undefined) =>
  sameText(a ?? "") === sameText(b ?? "");

type Light = { id: string; name: string; model: string | null; brand: string };

/** The product a row without an ID is about, null for a new one, or what's unclear. */
function findByName(
  { name = "", brand, model }: Partial<Record<string, string>>,
  all: Light[],
): Light | null | string {
  const named = all.filter((p) => same(p.name, name));
  const exact = named.filter(
    (p) => same(p.brand, brand) && same(p.model, model),
  );
  // One side may not have the brand or model yet: a list from a supplier, say
  const fits = exact.length
    ? exact
    : named.filter(
        (p) =>
          (!p.brand || !brand || same(p.brand, brand)) &&
          (!p.model || !model || same(p.model, model)),
      );
  if (fits.length > 1)
    return `${fits.length} products have this name, brand and model number. Use a row from an exported file, with its ID.`;
  return fits[0] ?? null;
}

/** Reads the rows against what's stored, without saving. */
async function readRows(rows: SheetRow[]) {
  const ids = rows.flatMap((r) =>
    UUID.test(r.cells.id ?? "") ? [(r.cells.id as string).toLowerCase()] : [],
  );
  const load = (id: string[]) =>
    prisma.product.findMany({
      where: { id: { in: id } },
      include: {
        brand: { select: { name: true } },
        category: {
          select: { name: true, parent: { select: { name: true } } },
        },
      },
    });
  const [names, byId] = await Promise.all([sheetNames(), load(ids)]);
  const lists = toLists(names.brands, names.categories);
  const stored = new Map(byId.map((p) => [p.id, p]));

  // The rest by name. An ID that's unknown here comes from a deleted product or another
  // database, so those rows go by name too
  const idOf = (r: SheetRow) => {
    const id = r.cells.id?.toLowerCase() ?? "";
    return stored.has(id) ? id : null;
  };
  const found = new Map<number, string | null>();
  const unclear = new Map<number, string>();
  /** Rows without an ID, with the name in order and what it says filled in. */
  const tidied = new Map<number, SheetRow>();
  const nameless = rows.filter((r) => !idOf(r) && r.cells.name);
  if (nameless.length) {
    const brands = names.brands.map((b) => b.name);
    const tidy = (p: { name: string; brand: string; model: string | null }) =>
      tidyName({ ...p, model: p.model ?? "" }, brands);
    const [products, { warrantyMonths }] = await Promise.all([
      prisma.product.findMany({
        select: {
          id: true,
          name: true,
          model: true,
          brand: { select: { name: true } },
        },
      }),
      getSalesSettings(),
    ]);
    const all = products.map((p) => ({ ...p, brand: p.brand?.name ?? "" }));
    const inOrder = all.map((p) => ({ ...p, ...tidy(p) }));
    for (const r of nameless) {
      const { name = "", brand = "", model = "" } = r.cells;
      const own = tidy({
        name,
        brand: lists.brands.get(sameText(brand))?.name ?? brand,
        model,
      });
      // As it's written, else by what the name says: "Digital Multimeter, Fluke, 117" is
      // the "Fluke 117 Digital Multimeter"
      const written = findByName(r.cells, all);
      const hit = written ?? findByName(own, inOrder);
      if (typeof hit === "string") {
        unclear.set(r.row, hit);
        continue;
      }
      found.set(r.row, hit?.id ?? null);
      if (!hit)
        tidied.set(r.row, {
          ...r,
          cells: {
            ...r.cells,
            ...own,
            warranty: r.cells.warranty || String(warrantyMonths),
          },
        });
      else if (!written)
        // It has its name already
        tidied.set(r.row, { ...r, cells: { ...r.cells, name: "" } });
    }
    const more = [...found.values()].filter(
      (id): id is string => id !== null && !stored.has(id),
    );
    if (more.length) for (const p of await load(more)) stored.set(p.id, p);
  }

  const read = rows.map((given) => {
    const row = tidied.get(given.row) ?? given;
    const id = idOf(row) ?? found.get(row.row) ?? null;
    const before = id ? (stored.get(id) ?? null) : null;
    const listed: ListedProduct | null = before && {
      values: toFormValues(before),
      brand: before.brand?.name ?? "",
      category: categoryPath(
        before.category.name,
        before.category.parent?.name,
      ),
    };
    const { product, changes, problem } = readRow(row, listed, lists);
    const v = product.values;
    const input =
      problem || (before && !changes.length)
        ? null
        : readProductForm(toFormData(v));
    const first =
      input && !input.success
        ? Object.values(fieldErrorsOf(input.error))[0]
        : undefined;
    const why =
      unclear.get(row.row) ??
      (!v.name.trim() ? "It has no product name." : undefined) ??
      problem ??
      (!v.categoryId ? "Category: a new product needs one." : undefined) ??
      (first && `${first}.`.replace(/([.!?])\.$/, "$1"));
    return {
      row,
      before,
      input: input?.success ? input.data : null,
      result: {
        row: row.row,
        name:
          shownName(v.name || row.cells.name || "", product.brand, v.model) ||
          "No name",
        kind: why
          ? "problem"
          : !before
            ? "new"
            : changes.length
              ? "update"
              : "same",
        key:
          before?.id ??
          [v.name, product.brand, v.model].map(sameText).join("|"),
        sku: v.sku && v.sku !== before?.sku ? v.sku : undefined,
        changes: before ? changes : [],
        problem: why,
      } as RowResult,
    };
  });

  // SKUs have to be unique
  const skus = read.flatMap((r) => r.result.sku ?? []);
  if (skus.length) {
    const taken = await prisma.product.findMany({
      where: { sku: { in: skus } },
      select: { id: true, sku: true, ...shownSelect },
    });
    for (const { result, before } of read) {
      const other = taken.find(
        (t) => t.sku === result.sku && t.id !== before?.id,
      );
      if (other && result.kind !== "problem") {
        result.kind = "problem";
        result.problem = `SKU: “${other.sku}” already belongs to ${shownProduct(other)}.`;
      }
    }
  }
  return read;
}

export async function checkRows(rows: SheetRow[]): Promise<RowResult[]> {
  await requireStaff();
  return (await readRows(rows)).map((r) => r.result);
}

/** Saves the rows that can be; the others come back as a problem. */
export async function saveRows(rows: SheetRow[]): Promise<RowResult[]> {
  const staff = await requireStaff();
  const read = await readRows(rows);
  const saved: string[] = [];
  const was = {
    slugs: [] as string[],
    categoryIds: [] as string[],
    brandIds: [] as string[],
  };
  try {
    for (const { before, input, result } of read) {
      if (!input || result.kind === "problem") continue;
      try {
        if (before) {
          const data = productData(input, before.slug);
          await prisma.product.update({ where: { id: before.id }, data });
          saved.push(before.id);
          was.slugs.push(before.slug);
          was.categoryIds.push(before.categoryId);
          if (before.brandId) was.brandIds.push(before.brandId);
          const changed = changedFields(before, data);
          if (before.status !== data.status)
            await logProduct(
              before.id,
              staff.id,
              "status",
              `${productStatusName[before.status]} → ${productStatusName[data.status]}, from Excel`,
            );
          if (changed.length)
            await logProduct(
              before.id,
              staff.id,
              "edited",
              `Edited ${changed.join(", ")}, from Excel`,
            );
        } else {
          const slug = await uniqueSlug(toSlug(input.name));
          const { id } = await prisma.product.create({
            data: productData(input, slug),
            select: { id: true },
          });
          saved.push(id);
          await logProduct(
            id,
            staff.id,
            "created",
            `Added from Excel as ${productStatusName[input.status].toLowerCase()}`,
          );
        }
      } catch (e) {
        if (!isUniqueClash(e)) throw e;
        result.kind = "problem";
        result.problem = "SKU: another product already uses it.";
      }
    }
  } finally {
    // Also when it stops halfway: the website shows what was saved
    if (saved.length) await refreshStorefront(saved, was, true);
  }
  return read.map((r) => r.result);
}
