// src/lib/admin/catalogue/product-save.ts
// Shared by everything that changes products (product-actions.ts, product-import.ts): a free
// web address, and their history.
import "server-only";
import { prisma } from "@/lib/prisma";

export async function uniqueSlug(base: string, excludeId?: string) {
  const root = base.slice(0, 110) || "product";
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const clash = await prisma.product.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!clash) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export function logProduct(
  productId: string,
  staffId: string,
  action: string,
  detail: string,
) {
  return prisma.activity.create({
    data: {
      subjectType: "PRODUCT",
      subjectId: productId,
      staffId,
      action,
      detail,
    },
  });
}
