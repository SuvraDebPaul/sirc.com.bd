// src/app/(dashboard)/admin/purchases/new/page.tsx
// New purchase: blank, from a supplier (?supplier=), or with what a sales order still needs
// (?order=).

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PurchaseForm } from "@/components/admin/purchases/purchase-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { newPurchaseValues } from "@/lib/admin/purchases/purchases";
import { quotationSigners } from "@/lib/admin/sales/quotations";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "New purchase" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewPurchasePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewPurchaseView {...props} />
    </Suspense>
  );
}

async function NewPurchaseView({ searchParams }: Props) {
  const sp = await searchParams;
  const supplier = one(sp.supplier);
  const order = one(sp.order);
  const product = one(sp.product);
  const [initial, signers] = await Promise.all([
    newPurchaseValues({ supplier, order, product }),
    quotationSigners(),
  ]);
  const deal = initial.lines.find((l) => l.forDeal)?.forDeal;
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={
          order
            ? { href: `/admin/orders/${order}`, label: "Sales order" }
            : supplier
              ? { href: `/admin/suppliers/${supplier}`, label: "Supplier" }
              : product
                ? { href: `/admin/stock/${product}`, label: "Stock" }
                : { href: "/admin/purchases", label: "Purchases" }
        }
        title="New purchase"
        description={
          deal
            ? `Items for ${deal}. Pick the supplier and enter their prices. Buying from more than one? Remove the lines for the others and make another purchase after this.`
            : "Pick the supplier, add the items and their prices, then save."
        }
      />
      <PurchaseForm initial={initial} signers={signers} />
    </div>
  );
}
