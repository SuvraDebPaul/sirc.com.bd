// src/app/(dashboard)/admin/supplier-payments/page.tsx
// Payments made: what went out to suppliers and what isn't used yet, then every payment,
// newest first.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  SupplierPaymentFigures,
  SupplierPaymentLines,
} from "@/components/admin/purchases/supplier-payment-list";
import { PaymentsFrame } from "@/components/admin/shared/lists/payments-frame";
import {
  getSupplierPaymentFigures,
  listSupplierPayments,
} from "@/lib/admin/purchases/supplier-payments";
import { getSupplierFigures } from "@/lib/admin/purchases/suppliers";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Payments made" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SupplierPaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SupplierPaymentsView {...props} />
    </Suspense>
  );
}

async function SupplierPaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, open, data] = await Promise.all([
    getSupplierPaymentFigures(),
    getSupplierFigures(),
    listSupplierPayments({
      q,
      page: one(sp.page),
      mode: one(sp.mode),
      when: one(sp.when),
      left: one(sp.left),
    }),
  ]);
  return (
    <PaymentsFrame
      title="Payments made"
      base="/admin/supplier-payments"
      deleted={Boolean(sp.deleted)}
      q={q}
      data={data}
      figures={
        <SupplierPaymentFigures
          f={figures}
          open={open}
          when={data.when}
          left={data.left}
        />
      }
      search="Payment, supplier or purchase"
      add="Pay a supplier"
      none="Use Pay supplier on a purchase, or record one here."
    >
      <SupplierPaymentLines
        rows={data.rows}
        today={dhakaToday()}
        sender={figures.staff.name}
      />
    </PaymentsFrame>
  );
}
