// src/app/(dashboard)/admin/payments/[id]/edit/page.tsx
// Change a recorded payment (amount, date, mode, how it's applied).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PaymentForm } from "@/components/admin/sales/payment-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { paymentFormValues } from "@/lib/admin/sales/payments";

export const metadata: Metadata = { title: "Edit payment" };

type Props = { params: Promise<{ id: string }> };

export default function EditPaymentPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditPaymentView {...props} />
    </Suspense>
  );
}

async function EditPaymentView({ params }: Props) {
  const { id } = await params;
  const initial = await paymentFormValues({ id });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/payments/${id}`, label: initial.number }}
        title={`Edit ${initial.number}`}
        description={
          initial.customer ? `From ${initial.customer.label}` : undefined
        }
      />
      <PaymentForm initial={initial} />
    </div>
  );
}
