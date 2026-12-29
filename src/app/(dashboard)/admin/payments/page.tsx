// src/app/(dashboard)/admin/payments/page.tsx
// Payments received: what came in and what isn't used yet, then every payment, newest first.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  PaymentFigures,
  PaymentLines,
} from "@/components/admin/sales/payment-list";
import { PaymentsFrame } from "@/components/admin/shared/lists/payments-frame";
import { getPaymentFigures, listPayments } from "@/lib/admin/sales/payments";
import { dhakaToday } from "@/lib/dates";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "Payments received" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <PaymentsView {...props} />
    </Suspense>
  );
}

async function PaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getPaymentFigures(),
    listPayments({
      q,
      page: one(sp.page),
      mode: one(sp.mode),
      when: one(sp.when),
      left: one(sp.left),
    }),
  ]);
  return (
    <PaymentsFrame
      title="Payments received"
      base="/admin/payments"
      deleted={Boolean(sp.deleted)}
      q={q}
      data={data}
      figures={<PaymentFigures f={figures} when={data.when} left={data.left} />}
      search="Receipt, customer or invoice"
      add="Record payment"
      none="Record one from an invoice's page, a customer's page, or here."
    >
      <PaymentLines
        rows={data.rows}
        today={dhakaToday()}
        sender={figures.staff.name}
      />
    </PaymentsFrame>
  );
}
