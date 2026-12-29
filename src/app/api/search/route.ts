// src/app/api/search/route.ts
// All results of a search as data; the search page itself shows the first ones.
import type { NextRequest } from "next/server";
import {
  cleanQuery,
  getSearchIndex,
  searchProducts,
} from "@/lib/catalog/search";

export async function GET(request: NextRequest) {
  const query = cleanQuery(request.nextUrl.searchParams.get("q"));
  const { products } = searchProducts(await getSearchIndex(), query);
  return Response.json(products);
}
