// src/app/api/menu/route.ts
// The header's menus as data. Built once and kept until the catalogue or its content changes.
import { getSiteMenu } from "@/lib/content/site-menu";

export async function GET() {
  return Response.json(await getSiteMenu());
}
