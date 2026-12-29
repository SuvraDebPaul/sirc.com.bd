// src/app/(dashboard)/admin/products/export/route.ts
// The products as an Excel file: all of them, the ones the list is filtered to, or with
// ?empty=1 only the headings. The same layout can be imported again.
import { sheetNames } from "@/lib/admin/catalogue/product-import";
import {
  categoryPath,
  choicesFor,
  SHEET_COLUMNS,
  SHEET_GUIDE,
  SHEET_NAME,
  toCells,
} from "@/lib/admin/catalogue/product-sheet";
import { getProductsForExport } from "@/lib/admin/catalogue/products";
import { requireStaff } from "@/lib/auth/session";
import { toFormValues } from "@/lib/catalog/form";
import { dhakaToday } from "@/lib/dates";
import { writeXlsx } from "@/lib/excel/xlsx";

export async function GET(request: Request) {
  await requireStaff();
  const sp = new URL(request.url).searchParams;
  const get = (k: string) => sp.get(k) || undefined;
  const empty = sp.has("empty");
  const [products, names] = await Promise.all([
    empty
      ? []
      : getProductsForExport({
          status: get("status"),
          q: get("q"),
          category: get("category"),
          brand: get("brand"),
          show: get("show"),
          need: get("need"),
          sort: get("sort") ?? "name",
        }),
    sheetNames(),
  ]);
  const brands = names.brands.map((b) => b.name);
  const categories = names.categories.map((c) =>
    categoryPath(c.name, c.parent),
  );
  const file = await writeXlsx({
    sheet: SHEET_NAME,
    columns: SHEET_COLUMNS.map((c) => ({
      ...c,
      choices: choicesFor(c.key, brands, categories),
    })),
    rows: products.map((p) => {
      const cells = toCells(
        {
          values: toFormValues(p),
          brand: p.brand?.name ?? "",
          category: categoryPath(p.category.name, p.category.parent?.name),
        },
        p.images.map((i) => i.url),
      );
      return SHEET_COLUMNS.map((c) => cells[c.key]);
    }),
    guide: {
      sheet: "How it works",
      title: "Products in Excel",
      lines: SHEET_GUIDE,
    },
  });
  const name = empty ? "SIRC-new-products" : `SIRC-products-${dhakaToday()}`;
  return new Response(file, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
